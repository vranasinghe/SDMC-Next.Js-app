"""Native page parity: original static pages vs the migrated Next.js routes (M4 onward).

    python -I tests/visual/page_parity.py <original-sdmc-dir> <out-dir> --pages index.html[,about.html,…]
                                          [--widths 375,768,1440] [--threshold 0]

<original-sdmc-dir>: an sdmc/ folder with a built (staging) dist/. The Next.js export must be built (`npm run build`).
Both servers are started here without a shell and always stopped. JavaScript is blocked on both
sides (server-rendered / no-JS state); JS-driven states are covered by the M7 interaction suites.

1. STRUCTURE — the WHOLE <body> is serialised on both sides (tag, every attribute, text) and must
   be identical. Normalisation: links/sources compared as resolved paths through the documented
   route mapping (about.html → /about); whitespace in text and style attributes collapsed;
   adjacent text nodes merged; comments ignored; <script>/<template> elements and Next.js'
   route announcer excluded. The original <body class> must equal the Next <main class>
   (deviation C2), which is then removed before comparing.
2. VISUAL — full-page screenshots (deterministic M0 procedure) at each width must match within
   --threshold % with the same page height. Nothing is injected or masked.
"""
import argparse, json, pathlib, re, subprocess, sys, time, urllib.request
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ap = argparse.ArgumentParser()
ap.add_argument("original"); ap.add_argument("out")
ap.add_argument("--pages", required=True)
ap.add_argument("--widths", default="375,768,1440")
ap.add_argument("--threshold", type=float, default=0.0)
ap.add_argument("--js", action="store_true", help="M9: visual comparison with JavaScript running on both sides (no structure step)")
ap.add_argument("--next-server", default="export", choices=["export"], help="the production server build behind scripts/serve.ts ("export" kept as the option name for compatibility)")
a = ap.parse_args()

ORIG_PORT, NEXT_PORT = 8090, 3100
ORIG, NEXT = f"http://127.0.0.1:{ORIG_PORT}", f"http://127.0.0.1:{NEXT_PORT}"
orig_root = pathlib.Path(a.original).resolve()
out = pathlib.Path(a.out); (out / "diff").mkdir(parents=True, exist_ok=True)
pages = a.pages.split(",")


UNKNOWN = "/this-page-does-not-exist-m6"


def route(rel):
    """Documented mapping (docs/nextjs/ROUTE_MAPPING.md): index.html → /, x.html → /x.
    404.html is compared as the response to an unknown URL on BOTH sides (the static preview
    server serves 404.html there with status 404; requested directly it would be a 200)."""
    if rel == "404.html": return UNKNOWN
    return "/" if rel == "index.html" else "/" + rel[: -len(".html")]


def original_path(rel):
    return UNKNOWN if rel == "404.html" else "/" + rel


HELPERS = r"""
window.__mapPath = (value, base) => {
  if (!value || /^(tel:|mailto:|data:|#)/.test(value)) return value;
  const u = new URL(value, base);
  if (!/^https?:\/\/127\.0\.0\.1/.test(u.origin)) return u.href;
  return u.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '') + u.hash;
};
window.__mapSrcset = (v, base) => v.split(',').map(s => {
  const [u, ...d] = s.trim().split(/\s+/); return [__mapPath(u, base), ...d].join(' ');
}).join(', ');
window.__serializeBody = () => {
  const SKIP = new Set(['script', 'template', 'next-route-announcer', 'noscript']);
  const norm = (n, v) => {
    if (n === 'href' || n === 'src') return __mapPath(v, location.href);
    if (n === 'srcset') return __mapSrcset(v, location.href);
    if (n === 'style') return v.replace(/\s*([:;])\s*/g, '$1').replace(/;$/, '');
    return v.replace(/\s+/g, ' ').trim();
  };
  // Next.js' streamed-metadata outlet: an EMPTY <div hidden> (only Suspense comments inside) as a
  // direct child of <body>. Not visible, not focusable, no content — excluded and reported (M4 §3 D3).
  const isNextMetadataOutlet = (c) => c.parentNode === document.body && c.tagName === 'DIV' && c.hasAttribute('hidden')
    && c.attributes.length === 1 && c.children.length === 0 && c.textContent.trim() === '';
  const children = (node) => {
    const out = []; let text = null;
    const flush = () => { if (text !== null) { const t = text.replace(/\s+/g, ' ').trim(); if (t) out.push(t); text = null; } };
    for (const c of node.childNodes) {
      if (c.nodeType === 1 && isNextMetadataOutlet(c)) continue;
      if (c.nodeType === 3) text = (text ?? '') + c.textContent;
      else if (c.nodeType === 1 && !SKIP.has(c.tagName.toLowerCase())) { flush(); out.push(walk(c)); }
    }
    flush();
    return out;
  };
  const walk = (node) => ({ t: node.tagName.toLowerCase(),
    a: Object.fromEntries([...node.attributes].map(x => [x.name, norm(x.name, x.value)]).sort((p, q) => p[0] < q[0] ? -1 : 1)),
    c: children(node) });
  return children(document.body);
};
"""
NORMALISE_CSS = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"
SETTLE_JS = """async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } window.scrollTo(0, 0); }"""
IMAGES_READY = "[...document.images].filter(i => i.getClientRects().length).every(i => i.complete && i.naturalWidth > 0)"


def wait_up(url, proc, name):
    deadline = time.time() + 60
    while time.time() < deadline:
        if proc.poll() is not None: raise SystemExit(f"{name} exited with code {proc.returncode}")
        try:
            urllib.request.urlopen(url, timeout=1); return
        except Exception:
            time.sleep(0.25)
    raise SystemExit(f"{name} did not start")


def first_diff(x, y, path="body"):
    """First difference between two serialised trees. Elements are {t, a, c}; text is a str."""
    if type(x) != type(y): return f"{path}: {str(x)[:140]} ≠ {str(y)[:140]}"
    if isinstance(x, dict):
        if x["t"] != y["t"]: return f"{path}: <{x['t']}> ≠ <{y['t']}>"
        if x["a"] != y["a"]:
            keys = sorted(set(x["a"]) | set(y["a"]))
            return f"{path}<{x['t']}> attributes differ: " + "; ".join(f"{k}: {x['a'].get(k)!r} ≠ {y['a'].get(k)!r}" for k in keys if x["a"].get(k) != y["a"].get(k))
        ident = f"#{x['a']['id']}" if "id" in x["a"] else (f".{x['a']['class'].split()[0]}" if x["a"].get("class") else "")
        return first_diff(x["c"], y["c"], f"{path} > {x['t']}{ident}")
    if isinstance(x, list):
        if len(x) != len(y):
            label = lambda c: c["t"] if isinstance(c, dict) else repr(c[:30])
            return f"{path}: {len(x)} children ≠ {len(y)}: {[label(c) for c in x]} vs {[label(c) for c in y]}"
        for i, (p, q) in enumerate(zip(x, y)):
            d = first_diff(p, q, f"{path}[{i}]")
            if d: return d
        return None
    return None if x == y else f"{path}: {x!r} ≠ {y!r}"


def open_side(browser, side, rel, w):
    # M8: a REAL no-JS browser (java_script_enabled=False) on both sides. Until M7, aborting the script
    # files was equivalent; since M8-D1 one page has a tiny inline script, which only a script-disabled
    # browser skips, like a visitor without JavaScript. The tool's own helpers are evaluated after
    # navigation (init scripts do not run with JavaScript disabled; Playwright's evaluate still does).
    # bypass_csp: the capture procedure injects a <style>, which the production CSP (tested in
    # tests/e2e/security.spec.ts) would block.
    # --js (M9, N23): the rendered state WITH JavaScript on both sides (sdmc.js vs the hydrated React
    # islands), reduced motion as in the M0 capture procedure. Visual comparison only: the DOM after
    # scripts ran is not compared (the no-JS structure above is the authoritative markup check).
    ctx = browser.new_context(viewport={"width": w, "height": 900}, reduced_motion="reduce", device_scale_factor=1,
                              bypass_csp=True, java_script_enabled=a.js)
    page = ctx.new_page()
    if side == "original":
        if not a.js: page.route("**/assets/js/sdmc.js", lambda r: r.abort())
        resp = page.goto(f"{ORIG}{original_path(rel)}", wait_until="networkidle")
    else:
        if not a.js: page.route(re.compile(r".*/_next/static/.*\.js(\?.*)?$"), lambda r: r.abort())
        resp = page.goto(f"{NEXT}{route(rel)}", wait_until="networkidle")
    page.evaluate(HELPERS)
    return ctx, page, (resp.status if resp else None)


def shoot(page, path, w):
    # add_style_tag relies on in-page script events; with JavaScript disabled the element is inserted directly.
    page.evaluate("css => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }", NORMALISE_CSS)
    # M8: with JavaScript disabled, in-page timers and wait_for_function polling do not run, so the
    # same settle procedure (scroll in 600 px steps, 60 ms apart; wait for fonts and every rendered
    # image) is driven from Python.
    h = page.evaluate("document.documentElement.scrollHeight")
    for y in range(0, h, 600):
        page.evaluate(f"window.scrollTo(0, {y})"); page.wait_for_timeout(60)
    page.evaluate("window.scrollTo(0, 0)")
    deadline = time.time() + 15
    while not (page.evaluate("document.fonts.status === 'loaded'") and page.evaluate(IMAGES_READY)):
        if time.time() > deadline: raise TimeoutError("fonts/images not ready within 15 s")
        page.wait_for_timeout(100)
    page.wait_for_timeout(400)
    h = page.evaluate("document.documentElement.scrollHeight")
    page.screenshot(path=str(path), full_page=True, clip={"x": 0, "y": 0, "width": w, "height": h})


servers = [
    subprocess.Popen(["node", str(orig_root / "build" / "serve.mjs"), f"--port={ORIG_PORT}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),
    subprocess.Popen(["node", "scripts/serve.ts", f"--port={NEXT_PORT}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),
]
structure, visual, failures = [], [], []
try:
    wait_up(ORIG + "/", servers[0], "original server"); wait_up(NEXT + "/", servers[1], "static-host emulator")
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="msedge")
        except Exception:
            browser = pw.chromium.launch()

        for rel in ([] if a.js else pages):
            data = {}
            for side in ("original", "next"):
                ctx, page, status = open_side(browser, side, rel, 1440)
                cls = page.evaluate("document.body.className" if side == "original" else "document.querySelector('main')?.className ?? ''")
                if side == "next": page.evaluate("document.querySelector('main')?.removeAttribute('class')")
                data[side] = {"status": status, "page_class": cls, "body": page.evaluate("__serializeBody()")}
                ctx.close()
            problems = {}
            if data["original"]["status"] != data["next"]["status"]: problems["status"] = f"{data['original']['status']} ≠ {data['next']['status']}"
            if data["original"]["page_class"] != data["next"]["page_class"]: problems["page-class"] = f"{data['original']['page_class']!r} ≠ {data['next']['page_class']!r}"
            d = first_diff(data["original"]["body"], data["next"]["body"])
            if d: problems["body"] = d
            structure.append({"page": rel, "route": route(rel), "identical": not problems, "differences": problems})
            if problems: failures.append(("structure", rel, problems))
            print(f"{'FAIL' if problems else 'ok  '} structure {rel} → {route(rel)}" + "".join(f"\n       {k}: {v}" for k, v in problems.items()), flush=True)

        for w in (int(x) for x in a.widths.split(",")):
            for rel in pages:
                name = f"{rel.replace('/', '_').replace('.html', '')}_{w}"
                shots = {}
                for side in ("original", "next"):
                    ctx, page, _ = open_side(browser, side, rel, w)
                    shots[side] = out / f"{name}.{side}.png"
                    shoot(page, shots[side], w)
                    ctx.close()
                ia = np.asarray(Image.open(shots["original"]).convert("RGB")).astype(int)
                ib = np.asarray(Image.open(shots["next"]).convert("RGB")).astype(int)
                hmin = min(ia.shape[0], ib.shape[0])
                diff = np.abs(ia[:hmin] - ib[:hmin]).max(axis=2) > 16
                pct = float(diff.mean() * 100)
                rec = {"page": rel, "width": w, "diff_pct": round(pct, 4), "diff_px": int(diff.sum()), "height_original": ia.shape[0], "height_next": ib.shape[0]}
                visual.append(rec)
                bad = pct > a.threshold or ia.shape[0] != ib.shape[0]
                if bad:
                    failures.append(("visual", name, rec))
                    Image.fromarray((diff * 255).astype("uint8")).save(out / "diff" / f"{name}.diff.png")
                else:
                    shots["original"].unlink(); shots["next"].unlink()
                print(f"{'FAIL' if bad else 'ok  '} visual {name}: {pct:.4f}% ({int(diff.sum())} px) {ia.shape[0]}→{ib.shape[0]}px", flush=True)
        browser.close()
finally:
    for s in servers:
        s.kill()
        try: s.wait(timeout=5)
        except Exception: pass

(out / "page-parity.json").write_text(json.dumps({"threshold_pct": a.threshold, "structure": structure, "visual": visual, "failures": len(failures)},
                                                  indent=1, ensure_ascii=False), encoding="utf-8")
print(f"\nstructure: {sum(r['identical'] for r in structure)}/{len(structure)} identical; "
      f"visual: {sum(1 for r in visual if (r['diff_px'] == 0 if a.threshold == 0 else r['diff_pct'] <= a.threshold) and r['height_original'] == r['height_next'])}/{len(visual)} "
      f"{'pixel-identical' if a.threshold == 0 else f'within {a.threshold}%'}")
sys.exit(1 if failures else 0)

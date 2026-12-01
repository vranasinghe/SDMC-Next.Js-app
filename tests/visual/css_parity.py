"""M2 CSS / font / image delivery parity: original static site vs the Next.js head.

    python -I tests/visual/css_parity.py <original-sdmc-dir> <out-dir> [--widths 375,768,1440]

<original-sdmc-dir> is an sdmc/ folder whose dist/ has been built (staging). The Next.js app must
be built (`npm run build`). Both servers are started here without a shell and always stopped.

For every original page and width:
  A = the original page from sdmc/build/serve.mjs, with sdmc.js blocked;
  B = the Next.js page "/" with the ORIGINAL page's <body> placed into it, Next's JS blocked.
So both screenshots contain identical body markup; the only difference is how the <head> loads
CSS, fonts and images, which is exactly what M2 migrates. No-JS on both sides keeps the
comparison independent of interactivity (M7). Captures use the deterministic M0 procedure
(animations off, reduced motion, lazy images scrolled into view and decoded, viewport-width clip).
Fails if any capture differs (> 16/255 on any channel) in more than --threshold percent of pixels
or changes page height, or if the stylesheet order differs.
"""
import argparse, json, pathlib, re, subprocess, sys, time, urllib.request
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ap = argparse.ArgumentParser()
ap.add_argument("original"); ap.add_argument("out")
ap.add_argument("--widths", default="375,768,1440")
ap.add_argument("--threshold", type=float, default=0.0)
a = ap.parse_args()

ORIG_PORT, NEXT_PORT = 8090, 3100
ORIG, NEXT = f"http://127.0.0.1:{ORIG_PORT}", f"http://127.0.0.1:{NEXT_PORT}"
orig_root = pathlib.Path(a.original).resolve()
out = pathlib.Path(a.out); (out / "diff").mkdir(parents=True, exist_ok=True)
pages = sorted(p.relative_to(orig_root / "dist").as_posix() for p in (orig_root / "dist").rglob("*.html"))

NORMALISE_CSS = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"
SETTLE_JS = """async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
  window.scrollTo(0, 0);
}"""
IMAGES_READY = "[...document.images].filter(i => i.getClientRects().length).every(i => i.complete && i.naturalWidth > 0)"
SHEETS = "[...document.styleSheets].map(s => s.href ? new URL(s.href).pathname : 'inline')"


def wait_up(url, proc, name):
    deadline = time.time() + 60
    while time.time() < deadline:
        if proc.poll() is not None: raise SystemExit(f"{name} exited with code {proc.returncode}")
        try:
            urllib.request.urlopen(url, timeout=1); return
        except Exception:
            time.sleep(0.25)
    raise SystemExit(f"{name} did not start")


def body_of(html):
    m = re.search(r"<body([^>]*)>(.*)</body>", html, re.S)
    cls = re.search(r'class="([^"]*)"', m.group(1))
    inner = re.sub(r"<script\b[^>]*>.*?</script>", "", m.group(2), flags=re.S)
    return (cls.group(1) if cls else ""), inner


def settle_and_shoot(page, path, w):
    page.add_style_tag(content=NORMALISE_CSS)
    page.evaluate("document.fonts.ready")
    page.evaluate(SETTLE_JS)
    page.wait_for_function(IMAGES_READY, timeout=15000)
    page.wait_for_timeout(400)
    h = page.evaluate("document.documentElement.scrollHeight")
    page.screenshot(path=str(path), full_page=True, clip={"x": 0, "y": 0, "width": w, "height": h})


servers = [
    subprocess.Popen(["node", str(orig_root / "build" / "serve.mjs"), f"--port={ORIG_PORT}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),
    subprocess.Popen(["node", "scripts/serve.ts", f"--port={NEXT_PORT}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),  # the production server build (npm run build)
]
results, failures = [], []
try:
    wait_up(ORIG + "/", servers[0], "original server"); wait_up(NEXT + "/", servers[1], "static-host emulator")
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="msedge")
        except Exception:
            browser = pw.chromium.launch()
        for w in (int(x) for x in a.widths.split(",")):
            for rel in pages:
                name = f"{rel.replace('/', '_').replace('.html', '')}_{w}"
                html = urllib.request.urlopen(f"{ORIG}/{rel}").read().decode("utf-8")
                body_class, body_html = body_of(html)
                shots, sheets = {}, {}
                for side in ("original", "next"):
                    ctx = browser.new_context(viewport={"width": w, "height": 900}, reduced_motion="reduce", device_scale_factor=1)
                    page = ctx.new_page()
                    if side == "original":
                        page.route("**/assets/js/sdmc.js", lambda r: r.abort())
                        page.goto(f"{ORIG}/{rel}", wait_until="networkidle")
                    else:
                        page.route(re.compile(r".*/_next/static/.*\.js(\?.*)?$"), lambda r: r.abort())
                        page.goto(f"{NEXT}/", wait_until="networkidle")
                        page.evaluate("([cls, html]) => { document.body.className = cls; document.body.innerHTML = html; }", [body_class, body_html])
                        page.wait_for_load_state("networkidle")
                    sheets[side] = page.evaluate(SHEETS)
                    shots[side] = out / f"{name}.{side}.png"
                    settle_and_shoot(page, shots[side], w)
                    ctx.close()
                ia = np.asarray(Image.open(shots["original"]).convert("RGB")).astype(int)
                ib = np.asarray(Image.open(shots["next"]).convert("RGB")).astype(int)
                hmin = min(ia.shape[0], ib.shape[0])
                diff = np.abs(ia[:hmin] - ib[:hmin]).max(axis=2) > 16
                pct = float(diff.mean() * 100)
                rec = {"page": rel, "width": w, "diff_pct": round(pct, 4), "height_original": ia.shape[0], "height_next": ib.shape[0],
                       "stylesheets_equal": sheets["original"] == sheets["next"]}
                results.append(rec)
                bad = pct > a.threshold or ia.shape[0] != ib.shape[0] or not rec["stylesheets_equal"]
                if bad:
                    failures.append(rec)
                    Image.fromarray((diff * 255).astype("uint8")).save(out / "diff" / f"{name}.diff.png")
                else:
                    shots["original"].unlink(); shots["next"].unlink()
                print(f"{'FAIL' if bad else 'ok  '} {name}: {pct:.4f}% {ia.shape[0]}→{ib.shape[0]}px sheets={'=' if rec['stylesheets_equal'] else '≠'}", flush=True)
        browser.close()
finally:
    for s in servers:
        s.kill()
        try: s.wait(timeout=5)
        except Exception: pass

(out / "css-parity.json").write_text(json.dumps({"threshold_pct": a.threshold, "captures": len(results), "failures": len(failures),
                                                 "original_stylesheets": sheets.get("original"), "results": results}, indent=1), encoding="utf-8")
print(f"\n{len(results)} captures, {len(failures)} failure(s), worst {max((r['diff_pct'] for r in results), default=0):.4f}%")
sys.exit(1 if failures else 0)

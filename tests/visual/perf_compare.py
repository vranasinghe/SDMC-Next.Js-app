"""M8 performance comparison (PERFORMANCE_BASELINE.md §5): the ORIGINAL Lighthouse runner
(sdmc/tests/lighthouse_run.py, unchanged; Lighthouse 12.6.0, Edge, mobile + desktop presets) run
ROUNDS times per target, interleaved, in one session on one machine; medians reported.

    python -I tests/visual/perf_compare.py <original-sdmc-dir> <out-dir> [--rounds 3]
        [--target original=http://127.0.0.1:8090 --target export=http://127.0.0.1:8097 ...]

<original-sdmc-dir>: an sdmc/ folder with lighthouse_run.py (a scratch worktree). Each target must
already be running. Pages: home, Tax Advisory, contact, consultation, services, Auditing.
Output: full reports (git-ignored locations only), summary-<target>-r<n>.json from the original
runner, and medians.json with scores, FCP/LCP/TBT/CLS, script bytes and total transfer per page.
"""
import argparse, json, pathlib, statistics, subprocess, sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ap = argparse.ArgumentParser()
ap.add_argument("original"); ap.add_argument("out")
ap.add_argument("--rounds", type=int, default=3)
ap.add_argument("--target", action="append", default=[])
a = ap.parse_args()
root = pathlib.Path(a.original).resolve()
out = pathlib.Path(a.out).resolve(); out.mkdir(parents=True, exist_ok=True)
targets = dict(t.split("=", 1) for t in a.target) or {"original": "http://127.0.0.1:8090", "export": "http://127.0.0.1:8097"}

PAGES = [("home", "index.html", ""), ("tax-advisory", "services/tax-advisory.html", "services/tax-advisory"), ("contact", "contact.html", "contact"),
         ("consultation", "consultation.html", "consultation"), ("services", "services.html", "services"), ("auditing", "services/auditing.html", "services/auditing")]

def report_name(label, pg, preset):  # the naming used by lighthouse_run.py
    return f"{label}_{pg.replace('/', '_').replace('.', '_')}_{preset}.json"

def metrics(path):
    d = json.loads(path.read_text(encoding="utf-8"))
    if d.get("runtimeError"): return None
    au, c = d["audits"], d["categories"]
    items = au.get("network-requests", {}).get("details", {}).get("items", [])
    script = sum(i.get("transferSize", 0) for i in items if i.get("resourceType") == "Script")
    script_dec = sum(i.get("resourceSize", 0) for i in items if i.get("resourceType") == "Script")
    return {
        **{k: round(v["score"] * 100) for k, v in c.items()},
        "fcp_ms": au["first-contentful-paint"]["numericValue"], "lcp_ms": au["largest-contentful-paint"]["numericValue"],
        "tbt_ms": au["total-blocking-time"]["numericValue"], "cls": au["cumulative-layout-shift"]["numericValue"],
        "transfer_kb": au["total-byte-weight"]["numericValue"] / 1024, "script_transfer_kb": script / 1024, "script_decoded_kb": script_dec / 1024,
        "requests": len(items),
        "a11y_failed": sorted(k for k, v in au.items() if v.get("score") == 0 and k in {r["id"] for r in c["accessibility"]["auditRefs"]}),
    }

results = {}
for r in range(1, a.rounds + 1):
    for t, base in targets.items():
        label = f"{t}-r{r}"
        pages = [orig if t == "original" else route for _, orig, route in PAGES]
        print(f"round {r} {t}: {base}", flush=True)
        subprocess.run([sys.executable, "-I", "tests/lighthouse_run.py", label, "--base", base, "--out", str(out), "--pages", *pages],
                       cwd=root, stdin=subprocess.DEVNULL)
        for key, orig, route in PAGES:
            pg = orig if t == "original" else route
            for preset in ("mobile", "desktop"):
                f = out / report_name(label, pg, preset)
                m = metrics(f) if f.exists() else None
                results.setdefault(t, {}).setdefault(key, {}).setdefault(preset, []).append(m)

med = {}
for t, pages in results.items():
    for key, presets in pages.items():
        for preset, runs in presets.items():
            ok = [x for x in runs if x]
            if not ok: med.setdefault(t, {}).setdefault(key, {})[preset] = {"runs": 0}; continue
            row = {k: statistics.median(x[k] for x in ok) for k in ok[0] if k != "a11y_failed"}
            row["runs"] = len(ok); row["perf_all"] = [x["performance"] for x in ok]; row["lcp_all"] = [round(x["lcp_ms"]) for x in ok]
            row["a11y_failed"] = sorted({f for x in ok for f in x["a11y_failed"]})
            med.setdefault(t, {}).setdefault(key, {})[preset] = row
(out / "medians.json").write_text(json.dumps(med, indent=1), encoding="utf-8")

for preset in ("mobile", "desktop"):
    print(f"\n{preset}: target/page  perf a11y bp seo | FCP LCP TBT CLS | JS transfer/decoded KB | total KB (median of runs)")
    for key, _, _ in PAGES:
        for t in targets:
            m = med.get(t, {}).get(key, {}).get(preset, {})
            if not m.get("runs"): print(f"  {key:13} {t:8} no data"); continue
            print(f"  {key:13} {t:8} {m['performance']:>4} {m['accessibility']:>4} {m['best-practices']:>3} {m['seo']:>3} | "
                  f"{m['fcp_ms']/1000:.1f}s {m['lcp_ms']/1000:.1f}s {m['tbt_ms']:.0f}ms {m['cls']:.3f} | {m['script_transfer_kb']:.0f}/{m['script_decoded_kb']:.0f} | {m['transfer_kb']:.0f}  perf{m['perf_all']} lcp{m['lcp_all']}")

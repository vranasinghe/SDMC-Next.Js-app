"""Runs the ORIGINAL static-site behaviour suites, unchanged, against both implementations.

    python -I tests/visual/run_original_suites.py <original-sdmc-dir> <out-dir> --suites interaction,focus,motion [--target both|original|next]

<original-sdmc-dir>: an sdmc/ folder (scratch worktree) whose dist/ is built. The suites run with
that folder as working directory (motion_checks reads its page list from dist/), exactly as they
run for the static site. Targets:
  original → sdmc/build/serve.mjs on 8090
  next     → the production server build behind scripts/serve.ts on 3100 and tests/visual/legacy_proxy.py on 8095 (.html → route)
The Next.js export must be built (`npm run build`). Servers are started without a shell and always stopped.
Output: per suite and target, the full log and the pass/fail counts.
"""
import argparse, json, pathlib, re, subprocess, sys, time, urllib.request

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ap = argparse.ArgumentParser()
ap.add_argument("original"); ap.add_argument("out")
ap.add_argument("--suites", default="interaction,focus,motion")
ap.add_argument("--target", default="both", choices=["both", "original", "next"])
ap.add_argument("--next-server", default="export", choices=["export"], help="the production server build behind scripts/serve.ts ("export" kept as the option name for compatibility)")
a = ap.parse_args()

root = pathlib.Path(a.original).resolve()
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
here = pathlib.Path(__file__).resolve().parent
targets = ["original", "next"] if a.target == "both" else [a.target]


def wait_up(url, proc, name):
    deadline = time.time() + 60
    while time.time() < deadline:
        if proc.poll() is not None: raise SystemExit(f"{name} exited with code {proc.returncode}")
        try:
            urllib.request.urlopen(url, timeout=1); return
        except urllib.error.HTTPError:
            return
        except Exception:
            time.sleep(0.25)
    raise SystemExit(f"{name} did not start")


def counts(text):
    passed = len(re.findall(r"^\s*(?:✔|PASS|ok)\b", text, re.M))
    failed = len(re.findall(r"^\s*(?:✘|✖|FAIL)\b", text, re.M))
    summary = re.findall(r"(\d+)\s*/\s*(\d+)", text.strip().splitlines()[-1] if text.strip() else "")
    return {"passed_lines": passed, "failed_lines": failed, "last_line": text.strip().splitlines()[-1] if text.strip() else "", "summary": summary}


procs = []
results = {}
try:
    if "original" in targets:
        procs.append(subprocess.Popen(["node", str(root / "build" / "serve.mjs"), "--port=8090"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        wait_up("http://127.0.0.1:8090/", procs[-1], "original server")
    if "next" in targets:
        procs.append(subprocess.Popen(["node", "scripts/serve.ts", "--port=3100"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        wait_up("http://127.0.0.1:3100/", procs[-1], "static-host emulator")
        procs.append(subprocess.Popen([sys.executable, "-I", str(here / "legacy_proxy.py"), "8095", "http://127.0.0.1:3100"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        wait_up("http://127.0.0.1:8095/index.html", procs[-1], "legacy proxy")
    bases = {"original": "http://127.0.0.1:8090", "next": "http://127.0.0.1:8095"}
    for suite in a.suites.split(","):
        for t in targets:
            r = subprocess.run([sys.executable, "-I", f"tests/{suite}_checks.py", "--base", bases[t]], cwd=root, capture_output=True, text=True, encoding="utf-8", errors="replace", stdin=subprocess.DEVNULL)
            text = r.stdout + ("\n--- stderr ---\n" + r.stderr if r.stderr.strip() else "")
            (out / f"{suite}-{t}.txt").write_text(text, encoding="utf-8")
            results[f"{suite}/{t}"] = {"exit": r.returncode, **counts(r.stdout)}
            print(f"{suite:12} {t:8} exit={r.returncode}  {results[f'{suite}/{t}']['last_line']}", flush=True)
finally:
    for p in procs:
        p.kill()
        try: p.wait(timeout=5)
        except Exception: pass

(out / "original-suites.json").write_text(json.dumps(results, indent=1, ensure_ascii=False), encoding="utf-8")
sys.exit(0 if all(v["exit"] == 0 for v in results.values()) else 1)

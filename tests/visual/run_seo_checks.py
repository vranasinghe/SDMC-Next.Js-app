"""Runs the ORIGINAL static-site SEO checks (sdmc/tests/seo_checks.py) against the Next.js
production server, with exactly the two documented adaptations (TEST_MATRIX N11, M8_REPORT §3):

  1. the expected canonical/og:url is the extensionless route (https://sdmc.lk/about instead of
     https://sdmc.lk/about.html; decision D-5);
  2. the 404 page carries no og:url (no canonical either, which the original never checked on 404;
     M0 finding F-04).

Every other check — title/description lengths and uniqueness, robots, Open Graph, Twitter,
viewport/lang/favicon, one H1, heading order, alt texts, link names, JSON-LD, sitemap = indexable
pages, robots.txt — runs unchanged. The patched copy is written next to the evidence; if the
original lines change, patching fails loudly instead of silently testing something else.

    python -I tests/visual/run_seo_checks.py <original-sdmc-dir> <out-dir> [--next http://127.0.0.1:3100]

<original-sdmc-dir> must hold a PRODUCTION dist/ (the page list comes from it, as in the original).
The Next.js server must be running a production build; requests go through legacy_proxy.py (.html → route).
"""
import argparse, pathlib, subprocess, sys, time, urllib.request
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ap = argparse.ArgumentParser()
ap.add_argument("original"); ap.add_argument("out")
ap.add_argument("--next", default="http://127.0.0.1:3100")
a = ap.parse_args()
root = pathlib.Path(a.original).resolve()
out = pathlib.Path(a.out).resolve(); out.mkdir(parents=True, exist_ok=True)
here = pathlib.Path(__file__).resolve().parent

src = (root / "tests" / "seo_checks.py").read_text(encoding="utf-8")
PATCHES = [
    ('        expect_url = f"{DOMAIN}/" if rel == "index.html" else f"{DOMAIN}/{rel}"\n',
     '        expect_url = f"{DOMAIN}/" if rel == "index.html" else f"{DOMAIN}/{rel[:-len(\'.html\')]}"  # M8 adaptation 1: extensionless routes\n'),
    ('        if not all(og.values()): probs.append("missing og:" + ",".join(k for k, v in og.items() if not v))\n',
     '        if not all(v for k, v in og.items() if not (is404 and k == "url")): probs.append("missing og:" + ",".join(k for k, v in og.items() if not v and not (is404 and k == "url")))  # M8 adaptation 2: no og:url on 404\n'),
]
for old, new in PATCHES:
    if src.count(old) != 1: raise SystemExit(f"cannot patch seo_checks.py (line changed?): {old.strip()}")
    src = src.replace(old, new)
patched = out / "seo_checks_m8_adapted.py"
patched.write_text(src, encoding="utf-8")

proxy = subprocess.Popen([sys.executable, "-I", str(here / "legacy_proxy.py"), "8096", a.next], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(80):
        try: urllib.request.urlopen("http://127.0.0.1:8096/robots.txt", timeout=1); break
        except Exception: time.sleep(0.25)
    r = subprocess.run([sys.executable, "-I", str(patched), "--base", "http://127.0.0.1:8096"], cwd=root, capture_output=True, text=True, encoding="utf-8", errors="replace", stdin=subprocess.DEVNULL)
    text = r.stdout + ("\n--- stderr ---\n" + r.stderr if r.stderr.strip() else "")
    (out / "seo-checks-next.txt").write_text(text, encoding="utf-8")
    print(text.strip().splitlines()[-1] if text.strip() else "(no output)")
    sys.exit(r.returncode)
finally:
    proxy.kill()

"""Local test proxy: lets the ORIGINAL static-site test suites (sdmc/tests/*.py, which request
`.html` URLs) run unchanged against the Next.js app.

    python -I tests/visual/legacy_proxy.py <listen-port> <next-origin>

Every request is forwarded to <next-origin> with the documented route mapping applied to the path
(docs/nextjs/ROUTE_MAPPING.md): /index.html → /, /about.html → /about,
/services/tax-advisory.html → /services/tax-advisory. Everything else (assets, /_next/…) passes
through unchanged. Status, headers and body are returned as-is; redirects are not followed. The
method and body are forwarded too, so any non-GET request a page might make stays visible to the
suites' network checks. Test tooling only — never deployed.
"""
import http.server, socketserver, sys, urllib.error, urllib.request
from urllib.parse import urlsplit, urlunsplit

PORT, TARGET = int(sys.argv[1]), sys.argv[2].rstrip("/")


def mapped(path):
    parts = urlsplit(path)
    p = parts.path
    if p.endswith("/index.html"): p = p[: -len("index.html")]
    elif p.endswith(".html"): p = p[: -len(".html")]
    if p != "/" and p.endswith("/"): p = p[:-1]
    return urlunsplit(("", "", p, parts.query, ""))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None


OPENER = urllib.request.build_opener(NoRedirect)


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _forward(self):
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in ("host", "accept-encoding", "connection")}
        req = urllib.request.Request(TARGET + mapped(self.path), data=body, headers=headers, method=self.command)
        try:
            res = OPENER.open(req, timeout=30)
        except urllib.error.HTTPError as e:
            res = e
        data = res.read()
        self.send_response(res.status if hasattr(res, "status") else res.code)
        for k, v in res.headers.items():
            if k.lower() not in ("transfer-encoding", "connection", "content-length", "content-encoding"):
                self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD": self.wfile.write(data)

    do_GET = do_HEAD = do_POST = do_PUT = do_PATCH = do_DELETE = do_OPTIONS = _forward

    def log_message(self, *a): pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    Server(("127.0.0.1", PORT), Handler).serve_forever()

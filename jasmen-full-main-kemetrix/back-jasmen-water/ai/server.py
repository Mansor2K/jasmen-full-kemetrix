"""
Tiny HTTP wrapper around leak_predictor.predict_leak for the Node backend.
Standard library only (no extra dependencies beyond requirements.txt).

    python server.py            # listens on 127.0.0.1:8001

POST /predict  {"samples": [{"id": "...", "readings": [288 cumulative numbers]}, ...],
                "input_type": "cumulative" | "usage"}      (input_type optional)
  -> 200 {"results": [ ...predict_leak output, same order... ]}
GET  /health   -> 200 {"status": "ok"}

Environment: LEAK_HOST (127.0.0.1), LEAK_PORT (8001),
             LEAK_SERVICE_TOKEN (optional; if set, requests need header X-Leak-Token).
Keep it bound to 127.0.0.1 - only the Node backend on the same machine should reach it.
"""
import hmac
import json
import os
import sys
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from leak_predictor import N_READINGS, predict_leak

HOST = os.environ.get("LEAK_HOST", "127.0.0.1")
PORT = int(os.environ.get("LEAK_PORT", "8001"))
TOKEN = os.environ.get("LEAK_SERVICE_TOKEN", "")
MAX_BODY_BYTES = 5 * 1024 * 1024
MAX_SAMPLES = 1000


def _json_default(o):
    # numpy scalars (np.bool_, np.float32, ...) -> plain Python values
    return o.item() if hasattr(o, "item") else str(o)


class Handler(BaseHTTPRequestHandler):
    server_version = "LeakService/1.0"

    def _send(self, code, obj):
        body = json.dumps(obj, default=_json_default).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _authorized(self):
        if not TOKEN:
            return True
        return hmac.compare_digest(self.headers.get("X-Leak-Token", ""), TOKEN)

    def do_GET(self):
        if self.path == "/health":
            return self._send(200, {"status": "ok"})
        self._send(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/predict":
            return self._send(404, {"error": "not found"})
        if not self._authorized():
            return self._send(401, {"error": "unauthorized"})

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self._send(400, {"error": "bad Content-Length"})
        if length <= 0 or length > MAX_BODY_BYTES:
            return self._send(413 if length > 0 else 400, {"error": "body missing or too large"})

        try:
            payload = json.loads(self.rfile.read(length))
        except (ValueError, UnicodeDecodeError):
            return self._send(400, {"error": "body must be JSON"})

        samples = payload.get("samples") if isinstance(payload, dict) else None
        if not isinstance(samples, list):
            return self._send(400, {"error": '"samples" must be a list'})
        if len(samples) > MAX_SAMPLES:
            return self._send(413, {"error": f"at most {MAX_SAMPLES} samples per call"})
        input_type = payload.get("input_type", "cumulative")

        try:
            results = predict_leak(samples, input_type=input_type)
        except ValueError as e:  # bad input_type / samples shape
            return self._send(400, {"error": str(e)})
        except Exception:
            traceback.print_exc()
            return self._send(500, {"error": "prediction failed"})
        self._send(200, {"results": results})

    def log_message(self, fmt, *args):
        sys.stderr.write("[leak-service] " + (fmt % args) + "\n")


def main():
    # Warm-up: loads and caches the model so the first real request is fast and a
    # broken model / wrong library version fails at startup, not at midnight.
    warm = predict_leak([[0.0] * N_READINGS])[0]
    if not warm.get("ok"):
        raise SystemExit(f"model warm-up failed: {warm}")
    print(f"[leak-service] model loaded; listening on http://{HOST}:{PORT}", flush=True)
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()

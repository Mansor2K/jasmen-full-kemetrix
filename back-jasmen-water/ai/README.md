# Leak detection service

Python wrapper around the trained leak classifier (`leak_predictor.py` + `leak_model.joblib`
from the AI team - do not edit those two files; to update the model replace the .joblib only).

## Run (on the same server as the Node backend)

    cd back-jasmen-water/ai
    python3 -m venv .venv
    .venv/bin/pip install -r requirements.txt     # exact pinned versions are required
    .venv/bin/python server.py                    # http://127.0.0.1:8001

Keep it running with pm2 / systemd, e.g.

    pm2 start server.py --name leak-service --interpreter ./.venv/bin/python

`server.py` loads the model at startup and exits with an error if it can't (wrong library
versions, missing file), so check its log after deploying.

## Environment (Node `.env`)

    LEAK_SERVICE_URL=http://127.0.0.1:8001     # default
    LEAK_SERVICE_TOKEN=<random string>         # optional; set the same value for server.py
    LEAK_SERVICE_TIMEOUT_MS=10000              # optional
    LEAK_MAX_FILLED_RATIO=0.5                  # skip days where >50% of 5-min slots had no reading
    LEAK_ALERT_MIN_CONFIDENCE=0.7              # e-mail the resident for intermittent/continuous leaks

Server-side (`server.py`): `LEAK_HOST` (127.0.0.1), `LEAK_PORT` (8001), `LEAK_SERVICE_TOKEN`.

## Smoke test

    curl -s localhost:8001/health
    curl -s -X POST localhost:8001/predict -H 'Content-Type: application/json' \
      -d "{\"samples\":[{\"id\":\"t\",\"readings\":[$(python3 -c 'print(",".join(["0"]*288))')]}]}"

See `README_BACKEND.md` for the model's input requirements.

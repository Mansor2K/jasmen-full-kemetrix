"""
leak_predictor.py  --  single-file leak classifier.

Usage (backend):
    from leak_predictor import predict_leak
    results = predict_leak(samples)            # samples = cumulative meter readings, all at once

Needs `leak_model.joblib` in the SAME folder as this file (or pass model_path=...).
Requires: numpy, pandas, scikit-learn (same version as in requirements.txt), joblib.
"""
from pathlib import Path
import threading
import joblib
import numpy as np
import pandas as pd

__all__ = ["predict_leak", "LABEL_NAMES", "N_USAGE", "N_READINGS"]

N_USAGE = 287                 # number of per-interval usage values the model expects
N_READINGS = N_USAGE + 1      # number of cumulative readings needed to produce them (288)
DECIMALS = 3                  # training data had 3 decimals; usage is rounded to this

# The model only knows 0-3. CONFIRM these names with the data owner.
LABEL_NAMES = {0: "no_leak", 1: "minor_leak", 2: "intermittent_leak", 3: "continuous_leak"}

_DEFAULT_MODEL = Path(__file__).resolve().parent / "leak_model.joblib"
_cache = {}
_lock = threading.Lock()


# --------------------------------------------------------------------------- features
# IDENTICAL to the training notebook. Do NOT change without retraining the model.
def _run_lengths(nz):
    n, T = nz.shape
    longest_nz = np.zeros(n); longest_z = np.zeros(n)
    cur_nz = np.zeros(n); cur_z = np.zeros(n)
    for t in range(T):
        v = nz[:, t]
        cur_nz = np.where(v, cur_nz + 1, 0); cur_z = np.where(v, 0, cur_z + 1)
        longest_nz = np.maximum(longest_nz, cur_nz); longest_z = np.maximum(longest_z, cur_z)
    switches = (nz[:, 1:] != nz[:, :-1]).sum(1)
    return longest_nz, longest_z, switches


def make_features(X):
    nz = X > 0
    n, T = X.shape
    F = {}
    F["sum"] = X.sum(1); F["mean_nz"] = np.where(nz.sum(1) > 0, X.sum(1) / np.maximum(nz.sum(1), 1), 0)
    F["n_nz"] = nz.sum(1); F["frac_nz"] = nz.mean(1)
    F["max"] = X.max(1); F["std"] = X.std(1); F["min"] = X.min(1)
    for q in (50, 75, 90, 95):
        F[f"q{q}"] = np.percentile(X, q, axis=1)
    for name, sl in {"night": slice(0, 60), "morning": slice(60, 132), "noon": slice(132, 204), "evening": slice(204, 287)}.items():
        F[f"{name}_sum"] = X[:, sl].sum(1); F[f"{name}_nz"] = nz[:, sl].mean(1)
        F[f"{name}_min"] = X[:, sl].min(1); F[f"{name}_max"] = X[:, sl].max(1)
    F["night_ratio"] = F["night_sum"] / (F["sum"] + 1e-6)
    F["night_nz_ratio"] = F["night_nz"] / (F["frac_nz"] + 1e-6)
    ln, lz, sw_ = _run_lengths(nz)
    F["longest_nz_run"] = ln; F["longest_zero_run"] = lz; F["switches"] = sw_
    blocks = X[:, :286].reshape(n, 11, 26)
    for b in range(11):
        F[f"blk{b}_sum"] = blocks[:, b].sum(1); F[f"blk{b}_nz"] = (blocks[:, b] > 0).mean(1)
    for w in (12, 36):
        mw = np.lib.stride_tricks.sliding_window_view(X, w, axis=1).min(2)
        F[f"max_of_rollmin{w}"] = mw.max(1)
    return pd.DataFrame(F)


def _build_matrix(usage):
    X = np.asarray(usage, dtype=np.float32)
    return np.hstack([X, make_features(X).values]).astype(np.float32)


# --------------------------------------------------------------------------- model
def _load(model_path):
    path = str(Path(model_path).resolve())
    with _lock:
        if path not in _cache:
            _cache[path] = joblib.load(path)
        return _cache[path]


# --------------------------------------------------------------------------- input prep
def _prepare_one(readings, input_type):
    """Returns (usage[287] float array, warnings list). Raises ValueError for unusable input."""
    try:
        a = np.asarray(readings, dtype=np.float64)
    except (TypeError, ValueError):
        raise ValueError("readings must be a list of numbers")
    if a.ndim != 1:
        raise ValueError("readings must be a flat list of numbers")
    if not np.isfinite(a).all():
        raise ValueError("readings contain null/NaN/inf")

    warnings = []
    if input_type == "cumulative":
        if a.size != N_READINGS:
            raise ValueError(f"expected {N_READINGS} cumulative readings, got {a.size}")
        usage = np.diff(a)
        neg = int((usage < -1e-9).sum())
        if neg:
            warnings.append(f"{neg} negative difference(s) between consecutive readings "
                            f"(meter reset or bad reading) were set to 0")
        usage = np.clip(usage, 0, None)
    else:  # "usage"
        if a.size != N_USAGE:
            raise ValueError(f"expected {N_USAGE} usage values, got {a.size}")
        if (a < 0).any():
            raise ValueError("usage values must be >= 0")
        usage = a
    return np.round(usage, DECIMALS), warnings


# --------------------------------------------------------------------------- public API
def predict_leak(samples, input_type="cumulative", model_path=None):
    """
    Classify leak state for many samples in ONE call.

    samples     : list. Each item is either
                    - a list of numbers, or
                    - a dict {"id": <anything>, "readings": [numbers]}
                  input_type="cumulative" (default): 288 cumulative meter readings per sample, in time order.
                  input_type="usage"               : 287 per-interval usage values per sample.
    returns     : list of dicts, SAME ORDER as `samples`:
                  success -> {"id", "ok": True, "label": 0-3, "label_name", "is_leak", "confidence",
                              "probabilities": {name: p}, "warnings": [..]}
                  failure -> {"id", "ok": False, "error": "..."}      (one bad sample never fails the others)
    """
    if input_type not in ("cumulative", "usage"):
        raise ValueError('input_type must be "cumulative" or "usage"')
    if not isinstance(samples, (list, tuple)):
        raise ValueError("samples must be a list")

    bundle = _load(model_path or _DEFAULT_MODEL)
    model, weights = bundle["model"], np.asarray(bundle["class_weights"], dtype=np.float64)

    results = [None] * len(samples)
    ok_idx, ok_usage, ok_warn = [], [], []
    for i, s in enumerate(samples):
        sid = s.get("id") if isinstance(s, dict) else None
        try:
            readings = s["readings"] if isinstance(s, dict) else s
            usage, warn = _prepare_one(readings, input_type)
            ok_idx.append(i); ok_usage.append(usage); ok_warn.append(warn)
            results[i] = {"id": sid}
        except (ValueError, KeyError) as e:
            results[i] = {"id": sid, "ok": False, "error": str(e) if not isinstance(e, KeyError) else 'missing "readings"'}

    if ok_idx:
        P = model.predict_proba(_build_matrix(np.vstack(ok_usage))) * weights
        labels = P.argmax(1)
        P = P / P.sum(1, keepdims=True)
        for k, i in enumerate(ok_idx):
            lab = int(labels[k])
            results[i].update({
                "ok": True, "label": lab, "label_name": LABEL_NAMES.get(lab, str(lab)), "is_leak": lab != 0,
                "confidence": round(float(P[k, lab]), 4),
                "probabilities": {LABEL_NAMES[c]: round(float(P[k, c]), 4) for c in range(P.shape[1])},
                "warnings": ok_warn[k],
            })
    return results

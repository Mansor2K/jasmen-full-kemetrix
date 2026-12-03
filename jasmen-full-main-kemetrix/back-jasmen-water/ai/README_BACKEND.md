# Leak classifier — how to use

## Files (put both in the same folder of your project)
- `leak_predictor.py`   — the code
- `leak_model.joblib`   — the trained model
- `requirements.txt`    — exact library versions (important: must match)

## Call
```python
from leak_predictor import predict_leak

results = predict_leak(samples)      # ONE call for all samples
```
`samples` = list of items; each item is a list of **288 cumulative meter readings** (time order),
or a dict `{"id": "meter-1", "readings": [288 numbers]}`.

The function converts readings to per-interval usage itself (difference of consecutive readings,
negatives set to 0, rounded to 3 decimals). Do NOT convert before sending.
If you already have usage instead: `predict_leak(samples, input_type="usage")` with **287** values each.

## Output — list of dicts, same order as input
```json
{"id": "meter-1", "ok": true, "label": 3, "label_name": "continuous_leak", "is_leak": true,
 "confidence": 0.93,
 "probabilities": {"no_leak": 0.01, "minor_leak": 0.02, "intermittent_leak": 0.04, "continuous_leak": 0.93},
 "warnings": []}
```
Bad sample (others are still processed): `{"id": "meter-2", "ok": false, "error": "expected 288 cumulative readings, got 100"}`

`warnings` may say a meter reset / negative difference was found — review those readings.

## Requirements on the data (the model silently gives wrong answers if these are violated)
- Same **unit** and same **interval length** as the training data (confirm with the data owner).
- Readings in time order, evenly spaced, 288 per sample.
- Readings should have the same precision the training data had (3 decimals after differencing).

## Labels (confirm names with the data owner)
0 no_leak · 1 minor_leak · 2 intermittent_leak · 3 continuous_leak

## Expected quality (5-fold CV on training data)
accuracy ≈ 93.5%, macro-F1 ≈ 0.87. F1 per class: 0 → 0.97, 1 → 0.67, 2 → 0.92, 3 → 0.91.
Class 1 (minor leak) is the weakest: treat it as "suspected" and use `confidence` for alerts.

## Performance / notes
~0.1 s per 1000 samples on CPU; the model loads once on first call and is cached (thread-safe).
Do not edit the feature code in `leak_predictor.py`. To update the model, replace `leak_model.joblib` only.

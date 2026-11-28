# Train the model on Google Colab (sklearn is blocked on this PC)

Smart App Control on Windows blocks scipy/sklearn native DLLs, so real
walk-forward training can't run locally. Colab has a working ML stack.
The API only needs the resulting SQLite DB — no joblib required at runtime.

## What you need

- `psx-colab-bundle.zip` (on your Desktop — contains `backend/`, `scripts/`,
  `data/fixtures/`, `requirements.txt`; ~2.7 MB)
- A Google account → https://colab.research.google.com

## Steps

1. Open Colab → **File → Upload notebook** → choose
   `docs/train_on_colab.ipynb` from this repo (or create a blank notebook
   and paste the cells below).

2. In the notebook:
   - Run cell 1 (installs pandas/scikit-learn/joblib — ~1 min)
   - When prompted, upload `psx-colab-bundle.zip`
   - Run cell 2 (unzips + trains all 15 symbols — several minutes)
   - Run cell 3 (downloads `psx_signal_lab.db`)

3. Move the downloaded `psx_signal_lab.db` into this repo's `data/` folder
   (replace the existing one if present).

4. Restart the app: `npm start` → http://localhost:8090
   The API automatically serves the real trained signals — same endpoints,
   real `model_version` like `wf_h1_20261128T...`, real hit rates.

## Paste-in cells (if not using the .ipynb)

```python
# CELL 1 — deps
!pip install -q pandas scikit-learn joblib numpy
```

```python
# CELL 2 — upload zip, unzip, train
from google.colab import files
uploaded = files.upload()          # pick psx-colab-bundle.zip
import zipfile, os
os.makedirs('/content/repo', exist_ok=True)
with zipfile.ZipFile('/content/psx-colab-bundle.zip') as z:
    z.extractall('/content/repo')
%cd /content/repo
!python -m scripts.seed_demo
```

```python
# CELL 3 — download the trained database
from google.colab import files
files.download('/content/repo/data/psx_signal_lab.db')
```

## Notes

- Training uses the offline CSV fallback (`data/fixtures/psx_fallback.csv`,
  data as of 2026-11-26). For live Yahoo Finance data, run
  `python -m backend.data.ingest --source live` first (needs `yfinance`).
- The new run deactivates the `fixture_backfill` run automatically
  (`model_runs.is_active`), so the API switches to real predictions
  with no code changes.
- Keep `data/psx_signal_lab.db` out of git (`*.db` is gitignored).

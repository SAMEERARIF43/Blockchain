"""One-command offline demo seed: initializes SQLite, loads fallback CSV, and trains/persists active ML run."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.data.ingest import FALLBACK_CSV, QUALITY_REPORT_PATH, run_ingestion
from backend.db.database import DEFAULT_DB_PATH
from backend.models.train_all import ARTIFACTS_PATH, run_all_symbols


def seed_demo(
    db_path: Path = DEFAULT_DB_PATH,
    csv_path: Path = FALLBACK_CSV,
    quality_report_path: Path | None = None,
    artifacts_path: Path | None = None,
) -> dict:
    is_custom_db = Path(db_path) != Path(DEFAULT_DB_PATH)
    dq_out = quality_report_path or (Path(db_path).parent / "data_quality_report.json" if is_custom_db else QUALITY_REPORT_PATH)
    art_out = artifacts_path or (Path(db_path).parent / "ml_artifacts.json" if is_custom_db else ARTIFACTS_PATH)

    ingest_summary = run_ingestion(
        source="csv",
        db_path=db_path,
        csv_path=csv_path,
        export_fixtures=False,
        quality_report_path=dq_out,
    )
    train_summary = run_all_symbols(db_path=db_path, artifacts_path=art_out)
    return {
        "db_path": str(db_path),
        "data_as_of": ingest_summary["data_as_of"],
        "verified_symbols": ingest_summary["verified_symbols_count"],
        "model_version": train_summary["run_id"],
        "leakage_check_passed_all": train_summary["leakage_check_passed_all"],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed PSX Signal Lab SQLite DB offline for demo/testing.")
    parser.add_argument("--db-path", default=str(DEFAULT_DB_PATH))
    parser.add_argument("--csv-path", default=str(FALLBACK_CSV))
    args = parser.parse_args()

    res = seed_demo(db_path=Path(args.db_path), csv_path=Path(args.csv_path))
    print(
        f"Seeded {res['db_path']} | symbols={res['verified_symbols']} | "
        f"data_as_of={res['data_as_of']} | model_version={res['model_version']} | "
        f"leakage_ok={res['leakage_check_passed_all']}"
    )

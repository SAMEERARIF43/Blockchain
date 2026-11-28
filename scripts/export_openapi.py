"""Export the FastAPI OpenAPI schema to contracts/openapi.json.

Usage (from the repository root):
    .venv/Scripts/python.exe scripts/export_openapi.py

Run this whenever the API shape changes and share with Dev A.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.main import app  # noqa: E402

OUT = ROOT / "contracts" / "openapi.json"


def main():
    schema = app.openapi()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(schema, indent=2), encoding="utf-8")
    print(f"OpenAPI contract written to {OUT}")


if __name__ == "__main__":
    main()

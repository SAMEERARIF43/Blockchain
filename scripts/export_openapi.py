"""Export the FastAPI OpenAPI schema to contracts/openapi.json.

Usage:
    cd apps/api
    .venv/Scripts/python.exe ../../scripts/export_openapi.py

Run this whenever the API shape changes and share with Dev A.
"""

import json
from pathlib import Path

from app.main import app

OUT = Path(__file__).resolve().parent.parent / "contracts" / "openapi.json"


def main():
    schema = app.openapi()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(schema, indent=2), encoding="utf-8")
    print(f"OpenAPI contract written to {OUT}")


if __name__ == "__main__":
    main()

"""Pytest fixtures — force the API to serve fixture data, not the live DB.

Unit tests assert the API contract against fixtures/*.json. Pointing
PSX_DB_PATH at a guaranteed-nonexistent file makes live_repo fall back to
fixtures, so tests stay deterministic whether or not data/psx_signal_lab.db
has been seeded on this machine.
"""

import json
import os
import tempfile
from pathlib import Path

import pytest

os.environ["PSX_LIVE_DB_PATH"] = os.path.join(
    tempfile.gettempdir(), "psx_signal_lab_tests_nonexistent.db"
)

FIXTURE_DIR = Path(__file__).resolve().parents[2] / "fixtures"


def load_fixture(name: str):
    return json.loads((FIXTURE_DIR / name).read_text(encoding="utf-8"))


@pytest.fixture
def anyio_backend() -> str:
    """Run anyio-marked tests on asyncio only."""
    return "asyncio"

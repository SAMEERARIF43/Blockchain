"""Pytest fixtures — force the API to serve fixture data, not the live DB.

Unit tests assert the API contract against fixtures/*.json. Pointing
PSX_DB_PATH at a guaranteed-nonexistent file makes live_repo fall back to
fixtures, so tests stay deterministic whether or not data/psx_signal_lab.db
has been seeded on this machine.
"""

import os
import tempfile

os.environ["PSX_DB_PATH"] = os.path.join(
    tempfile.gettempdir(), "psx_signal_lab_tests_nonexistent.db"
)

"""The backup scripts must keep working, and the deployment guide must keep
pointing at them.

A backup that nobody runs, or a restore that silently fails, ends a customer
relationship. These checks are cheap and they fail long before a customer's
photos are gone.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
SCRIPTS = REPO / "scripts"
BACKUP = SCRIPTS / "backup.sh"
RESTORE = SCRIPTS / "restore.sh"
DEPLOYMENT = REPO / "docs" / "DEPLOYMENT.md"

# The backend image only carries `backend/`, so on a container run these files
# are not there. Skip instead of failing — the repo checkout (CI, the server)
# is where this test belongs.
pytestmark = pytest.mark.skipif(
    not SCRIPTS.is_dir(), reason="the repository root is not available here"
)


@pytest.fixture(scope="module")
def backup_text() -> str:
    return BACKUP.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def restore_text() -> str:
    return RESTORE.read_text(encoding="utf-8")


def test_both_scripts_exist():
    assert BACKUP.is_file()
    assert RESTORE.is_file()


def test_both_scripts_are_executable():
    for script in (BACKUP, RESTORE):
        assert os.access(script, os.X_OK), f"{script} must be executable (chmod +x)"


def test_both_scripts_parse():
    bash = shutil.which("bash")
    if bash is None:  # pragma: no cover — bash is present on every target
        pytest.skip("bash is not installed")
    for script in (BACKUP, RESTORE):
        result = subprocess.run([bash, "-n", str(script)], capture_output=True, text=True)
        assert result.returncode == 0, f"{script} does not parse:\n{result.stderr}"


def test_the_deployment_guide_names_the_scripts():
    deployment = DEPLOYMENT.read_text(encoding="utf-8")
    assert "scripts/backup.sh" in deployment
    assert "scripts/restore.sh" in deployment


def test_the_backup_takes_the_media_volume_too(backup_text):
    """The database alone is not the customer's data — the photos live in the
    media volume."""
    assert "/app/media" in backup_text
    assert "media-" in backup_text


def test_the_backup_verifies_what_it_wrote(backup_text):
    assert "pg_restore --list" in backup_text
    assert "gzip -t" in backup_text


def test_the_backup_never_prunes_when_a_step_fails(backup_text):
    """Retention runs after the dump; if the dump fails the script exits
    before it."""
    backup = backup_text
    assert backup.index("pg_dump") < backup.index("find \"$BACKUP_DIR\"")
    assert "exit 1" in backup or "fail " in backup


def test_the_restore_asks_before_it_overwrites(restore_text):
    assert "--yes" in restore_text
    assert "Restore anyway" in restore_text


def test_the_restore_restores_both_halves(restore_text):
    assert "pg_restore" in restore_text
    assert "/app/media" in restore_text

"""Paths shared by the API, launchers and local tooling, independent of cwd."""
from pathlib import Path

BACKEND = Path(__file__).resolve().parent
ROOT = BACKEND.parent
FRONTEND = ROOT / "frontend"
DIST = FRONTEND / "dist"
ENV_FILE = ROOT / ".env"
MIGRATIONS = BACKEND / "alembic.ini"
BENCHMARKS = ROOT / "docs" / "benchmarks"

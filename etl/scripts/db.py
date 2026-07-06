"""Shared DB connection helper for ETL scripts."""

import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

# repo-root .env (two levels up from this file)
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

DEFAULT_URL = "postgresql://cartolith:cartolith@localhost:5432/cartolith"


def connect() -> psycopg.Connection:
    return psycopg.connect(os.environ.get("DATABASE_URL", DEFAULT_URL))

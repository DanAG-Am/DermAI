import os
from pathlib import Path

from sqlalchemy import Column, MetaData, String, Table, create_engine
from sqlalchemy.engine import Engine


DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "dermai.db"
DATABASE_URL = os.getenv("DERMAI_DATABASE_URL", os.getenv("DERMAI_DB", f"sqlite:///{DEFAULT_DB_PATH}"))

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine: Engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
)

metadata = MetaData()
users = Table(
    "users",
    metadata,
    Column("id", String, primary_key=True),
    Column("email", String, unique=True, nullable=False),
    Column("password_hash", String, nullable=False),
    Column("created_at", String, nullable=False),
)
sessions = Table(
    "sessions",
    metadata,
    Column("token", String, primary_key=True),
    Column("user_id", String, nullable=False),
    Column("created_at", String, nullable=False),
)


def init_db() -> None:
    metadata.create_all(engine)

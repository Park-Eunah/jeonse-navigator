"""상담 내용을 저장한다.

DATABASE_URL이 있으면 Postgres(배포한 곳), 없으면 SQLite 파일(내 PC)에 저장한다.
"""

import json
import os
import sqlite3
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from app import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS consultations (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    facts TEXT NOT NULL,
    messages TEXT NOT NULL,
    owner TEXT
)
"""

_ready_url = None  # 표를 이미 만든 Postgres 주소


class NotConnected(Exception):
    """배포한 곳에 데이터베이스가 아직 연결되지 않았다."""


def _database_url() -> str:
    return os.getenv("DATABASE_URL", "").strip()


@contextmanager
def _connect() -> Iterator[Any]:
    """성공하면 저장하고, 오류가 나면 되돌린다."""
    url = _database_url()
    if url:
        with _postgres(url) as connection:
            yield connection
        return
    if config.ON_VERCEL:
        raise NotConnected  # Vercel에서는 파일이 남지 않아 SQLite를 쓸 수 없다

    connection = sqlite3.connect(os.getenv("DB_PATH") or config.BACKEND_DIR / "consultations.sqlite3")
    connection.row_factory = sqlite3.Row
    try:
        with connection:
            connection.execute(SCHEMA)
            columns = [row["name"] for row in connection.execute("PRAGMA table_info(consultations)")]
            if "owner" not in columns:  # 예전에 만든 파일
                connection.execute("ALTER TABLE consultations ADD COLUMN owner TEXT")
            yield connection
    finally:
        connection.close()


@contextmanager
def _postgres(url: str) -> Iterator[Any]:
    global _ready_url
    import psycopg  # 내 PC에서 SQLite만 쓸 때는 설치하지 않아도 된다
    from psycopg.rows import dict_row

    with psycopg.connect(url, row_factory=dict_row, prepare_threshold=None, connect_timeout=15) as connection:
        if _ready_url != url:
            with connection.transaction():
                connection.execute("SELECT pg_advisory_xact_lock(20261227)")  # 동시에 만들다 부딪히지 않게
                connection.execute(SCHEMA)
            _ready_url = url
        yield connection


def _run(db: Any, sql: str, values: tuple) -> Any:
    """SQL의 빈칸(?)을 데이터베이스에 맞는 기호로 바꿔 실행한다."""
    return db.execute(sql if isinstance(db, sqlite3.Connection) else sql.replace("?", "%s"), values)


def _now() -> str:
    return config.now().isoformat(timespec="microseconds")


def _to_dict(row: Any) -> dict:
    data = dict(row)
    data["facts"] = json.loads(data["facts"])
    data["messages"] = json.loads(data["messages"])
    return data


def create(owner: str, facts: dict) -> str:
    consultation_id = uuid.uuid4().hex
    now = _now()
    with _connect() as db:
        _run(
            db,
            "INSERT INTO consultations (id, created_at, updated_at, facts, messages, owner) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (consultation_id, now, now, json.dumps(facts, ensure_ascii=False), "[]", owner),
        )
    return consultation_id


def get(consultation_id: str, owner: str) -> dict | None:
    with _connect() as db:
        row = _run(
            db, "SELECT * FROM consultations WHERE id = ? AND owner = ?", (consultation_id, owner)
        ).fetchone()
    return _to_dict(row) if row else None


def list_recent(owner: str, limit: int = 5) -> list[dict]:
    with _connect() as db:
        rows = _run(
            db,
            "SELECT * FROM consultations WHERE owner = ? ORDER BY updated_at DESC LIMIT ?",
            (owner, limit),
        ).fetchall()
    return [_to_dict(row) for row in rows]


def update_facts(consultation_id: str, facts: dict) -> None:
    with _connect() as db:
        _run(
            db,
            "UPDATE consultations SET facts = ?, updated_at = ? WHERE id = ?",
            (json.dumps(facts, ensure_ascii=False), _now(), consultation_id),
        )


def add_messages(consultation_id: str, new_messages: list[dict]) -> None:
    select = "SELECT messages FROM consultations WHERE id = ?"
    with _connect() as db:
        # 동시에 두 질문이 와도 하나가 지워지지 않게 잠근다
        if isinstance(db, sqlite3.Connection):
            db.execute("BEGIN IMMEDIATE")
        else:
            select += " FOR UPDATE"
        row = _run(db, select, (consultation_id,)).fetchone()
        messages = json.loads(row["messages"]) + new_messages
        _run(
            db,
            "UPDATE consultations SET messages = ?, updated_at = ? WHERE id = ?",
            (json.dumps(messages, ensure_ascii=False), _now(), consultation_id),
        )


def delete(consultation_id: str, owner: str) -> bool:
    with _connect() as db:
        done = _run(db, "DELETE FROM consultations WHERE id = ? AND owner = ?", (consultation_id, owner))
        return done.rowcount > 0

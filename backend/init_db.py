"""Инициализация БД: таблицы, роли, настройки по умолчанию и лёгкие миграции.

Вызывается при старте приложения, из seed.py и create_admin.py.
Идемпотентна: существующие данные не перезаписываются. Миграция users
добавляет недостающие колонки (SQLite ALTER TABLE), а не пересоздаёт таблицу.
"""

from sqlalchemy import inspect, select

from database import Base, SessionLocal, engine
from models import Role, Setting

ROLES = ("admin", "player")
DEFAULT_SETTINGS = {
    "quiz_words": "8",
    "crossword_words": "8",
    "test_questions": "5",
    "ab_users_per_day": "200",
    "ab_max_days": "14",
    "ab_min_decision_day": "3",
}


def _ensure_user_columns() -> None:
    """Добавляет password_hash/role_id в существующую таблицу users, если их нет."""
    columns = {c["name"] for c in inspect(engine).get_columns("users")}
    with engine.begin() as conn:
        if "password_hash" not in columns:
            conn.exec_driver_sql(
                "ALTER TABLE users ADD COLUMN password_hash VARCHAR(128) NOT NULL DEFAULT ''"
            )
        if "role_id" not in columns:
            player_id = conn.exec_driver_sql(
                "SELECT id FROM roles WHERE name = 'player'"
            ).scalar_one()
            conn.exec_driver_sql(
                f"ALTER TABLE users ADD COLUMN role_id INTEGER NOT NULL "
                f"DEFAULT {player_id} REFERENCES roles(id)"
            )


def _ensure_game_session_columns() -> None:
    """Добавляет итоги теста (test_*) в существующую таблицу game_sessions."""
    columns = {c["name"] for c in inspect(engine).get_columns("game_sessions")}
    with engine.begin() as conn:
        for name in ("test_total", "test_correct", "test_seconds"):
            if name not in columns:
                conn.exec_driver_sql(f"ALTER TABLE game_sessions ADD COLUMN {name} INTEGER")


def init_db() -> None:
    """Создаёт таблицы, роли admin/player и настройки по умолчанию; мигрирует users и game_sessions."""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        for name in ROLES:
            if db.scalar(select(Role).where(Role.name == name)) is None:
                db.add(Role(name=name))
        for key, value in DEFAULT_SETTINGS.items():
            if db.get(Setting, key) is None:
                db.add(Setting(key=key, value=value))
        db.commit()
    _ensure_user_columns()
    _ensure_game_session_columns()

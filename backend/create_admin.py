"""Создание администратора: python create_admin.py <username> <password>.

Существующего пользователя не изменяет: при занятом username завершается
ошибкой. Пароль — не короче 8 символов. Запуск в контейнере:
docker compose exec backend python create_admin.py <username> <password>
"""

import sys

from sqlalchemy import select

from auth import hash_password
from database import SessionLocal
from init_db import init_db
from models import Role, User


def main() -> None:
    """Создаёт пользователя с ролью admin из аргументов командной строки."""
    if len(sys.argv) != 3:
        print("Использование: python create_admin.py <username> <password>")
        raise SystemExit(1)
    username, password = sys.argv[1], sys.argv[2]
    if len(password) < 8:
        print("Пароль должен быть не короче 8 символов")
        raise SystemExit(1)
    if len(password.encode()) > 72:
        print("Пароль слишком длинный (максимум 72 байта)")
        raise SystemExit(1)
    init_db()
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.username == username)) is not None:
            print(f"Пользователь {username} уже существует")
            raise SystemExit(1)
        role = db.scalar(select(Role).where(Role.name == "admin"))
        db.add(User(username=username, password_hash=hash_password(password), role=role))
        db.commit()
    print(f"Администратор {username} создан")


if __name__ == "__main__":
    main()

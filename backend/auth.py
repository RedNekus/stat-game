"""Аутентификация: bcrypt-хэши паролей, JWT-токены и зависимости FastAPI.

Секрет подписи — из переменной окружения JWT_SECRET (в проде обязателен свой).
"""

import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from database import get_db
from models import User

SECRET_KEY = os.getenv("JWT_SECRET", "dev-secret-change-me")
ALGORITHM = "HS256"
TOKEN_TTL = timedelta(hours=24)

_bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    """bcrypt-хэш пароля для хранения в БД."""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    """Проверка пароля по bcrypt-хэшу; пустой хэш (старые записи) не пускает."""
    if not password_hash or len(password.encode()) > 72:
        return False
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def create_token(user: User) -> str:
    """JWT с id пользователя и ролью; срок действия — TOKEN_TTL."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "role": user.role.name,
        "iat": now,
        "exp": now + TOKEN_TTL,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    """Пользователь по JWT из заголовка Authorization; 401 при невалидном токене."""
    if credentials is None:
        raise HTTPException(status_code=401, detail="Требуется авторизация")
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Невалидный токен")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Пользователь не найден")
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User | None:
    """Пользователь по JWT, если токен есть и валиден; иначе None.

    Для публичных ручек (отчёт об игре): вошедшему привязывается user_id,
    анониму игра не блокируется.
    """
    if credentials is None:
        return None
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        return db.get(User, int(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


def require_admin(user: User = Depends(get_current_user)) -> User:
    """Доступ только для роли admin; иначе 403."""
    if user.role.name != "admin":
        raise HTTPException(status_code=403, detail="Недостаточно прав")
    return user

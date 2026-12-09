# stat-game — викторина по статистике

## Стек
- Backend: FastAPI + SQLAlchemy + SQLite
- Frontend: vanilla JS (позже React)
- Инфраструктура: docker-compose (backend + nginx frontend)

## Структура
- backend/ — API
- frontend/ — статика (index.html, js/, style.css)
- data/ — SQLite файл (volume)

## Правила
- Type hints и docstrings обязательны
- Без глобальных переменных для состояния
- Фронт ходит на /api/ через nginx proxy
- CORS настроен через переменную CORS_ORIGINS
- SQLite путь из DATABASE_URL
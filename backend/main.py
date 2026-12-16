"""FastAPI-приложение викторины по статистике."""

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from auth import (
    create_token,
    get_current_user,
    get_optional_user,
    hash_password,
    require_admin,
    verify_password,
)
from crossword import generate_crossword, sample_terms
from database import get_db
from init_db import init_db
from models import Answer, GameSession, GameWord, Question, Role, Setting, Term, User
from schemas import (
    AnswerCreate,
    AnswerRead,
    CrosswordRead,
    GameCreatedRead,
    GameCrosswordCreate,
    GameQuizCreate,
    GameSessionDetail,
    GameSessionRead,
    GameTestCreate,
    GameWordRead,
    LoginRequest,
    PasswordChange,
    QuestionRead,
    RandomTermRead,
    SettingsRead,
    TermCreate,
    TermRead,
    TokenRead,
    UserCreate,
    UserRead,
    UserStatsRead,
    UsernameChange,
)
from seed import build_question


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Создаёт таблицы, роли и настройки по умолчанию при старте приложения."""
    init_db()
    yield


app = FastAPI(title="Stat Quiz API", lifespan=lifespan)

# CORS из переменной окружения
origins = os.getenv("CORS_ORIGINS", "http://localhost").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    """Проверка работоспособности сервиса."""
    return {"status": "ok"}


@app.post("/api/auth/login", response_model=TokenRead)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenRead:
    """Вход по логину и паролю: возвращает JWT и данные пользователя."""
    user = db.scalar(select(User).where(User.username == payload.username))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Неверный логин или пароль")
    return TokenRead(access_token=create_token(user), user=UserRead.model_validate(user))


@app.get("/api/auth/me", response_model=UserRead)
def get_me(user: User = Depends(get_current_user)) -> User:
    """Данные текущего пользователя по JWT."""
    return user


@app.put("/api/auth/me/username", response_model=UserRead)
def change_username(
    payload: UsernameChange,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> User:
    """Смена логина текущего пользователя; нужен текущий пароль."""
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=401, detail="Неверный текущий пароль")
    duplicate = db.scalar(
        select(User).where(User.username == payload.username, User.id != user.id)
    )
    if duplicate is not None:
        raise HTTPException(status_code=409, detail="Username уже занят")
    user.username = payload.username
    db.commit()
    db.refresh(user)
    return user


@app.put("/api/auth/me/password", status_code=204)
def change_password(
    payload: PasswordChange,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> None:
    """Смена пароля текущего пользователя; нужен текущий пароль."""
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=401, detail="Неверный текущий пароль")
    user.password_hash = hash_password(payload.new_password)
    db.commit()


@app.get("/api/settings", response_model=SettingsRead)
def get_settings(db: Session = Depends(get_db)) -> SettingsRead:
    """Настройки игры (публичные: нужны клиенту для запуска игры)."""
    values = {s.key: int(s.value) for s in db.scalars(select(Setting)).all()}
    return SettingsRead(**values)


@app.put("/api/settings", response_model=SettingsRead)
def update_settings(
    payload: SettingsRead,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> SettingsRead:
    """Обновление настроек игры (только админ)."""
    for key, value in payload.model_dump().items():
        setting = db.get(Setting, key)
        if setting is None:
            setting = Setting(key=key)
            db.add(setting)
        setting.value = str(value)
    db.commit()
    return payload


@app.get("/api/terms", response_model=list[TermRead])
def list_terms(db: Session = Depends(get_db)) -> list[Term]:
    """Список всех терминов словаря."""
    return list(db.scalars(select(Term)).all())


@app.post("/api/terms", response_model=TermRead, status_code=201)
def create_term(
    payload: TermCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> Term:
    """Добавление термина в словарь (только админ); вопрос генерируется сразу."""
    if db.scalar(select(Term).where(Term.word == payload.word)) is not None:
        raise HTTPException(status_code=409, detail="Термин уже есть в словаре")
    term = Term(word=payload.word, hint=payload.hint.strip())
    db.add(term)
    db.flush()
    terms = [{"word": t.word, "hint": t.hint} for t in db.scalars(select(Term)).all()]
    index = next(i for i, t in enumerate(terms) if t["word"] == term.word)
    db.add(build_question({"word": term.word, "hint": term.hint}, terms, index))
    db.commit()
    db.refresh(term)
    return term


@app.put("/api/terms/{term_id}", response_model=TermRead)
def update_term(
    term_id: int,
    payload: TermCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> Term:
    """Редактирование термина (только админ); вопрос перегенерируется."""
    term = db.get(Term, term_id)
    if term is None:
        raise HTTPException(status_code=404, detail="Термин не найден")
    duplicate = db.scalar(select(Term).where(Term.word == payload.word, Term.id != term_id))
    if duplicate is not None:
        raise HTTPException(status_code=409, detail="Термин уже есть в словаре")
    old_word = term.word
    term.word = payload.word
    term.hint = payload.hint.strip()
    terms = [{"word": t.word, "hint": t.hint} for t in db.scalars(select(Term)).all()]
    index = next(i for i, t in enumerate(terms) if t["word"] == term.word)
    question = db.scalar(select(Question).where(Question.correct_answer == old_word))
    new_question = build_question({"word": term.word, "hint": term.hint}, terms, index)
    if question is not None:
        question.text = new_question.text
        question.options_json = new_question.options_json
        question.correct_answer = new_question.correct_answer
        question.explanation = new_question.explanation
    else:
        db.add(new_question)
    db.commit()
    db.refresh(term)
    return term


@app.delete("/api/terms/{term_id}", status_code=204)
def delete_term(
    term_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> None:
    """Удаление термина (только админ) вместе с его вопросом и ответами на него."""
    term = db.get(Term, term_id)
    if term is None:
        raise HTTPException(status_code=404, detail="Термин не найден")
    question = db.scalar(select(Question).where(Question.correct_answer == term.word))
    if question is not None:
        db.execute(delete(Answer).where(Answer.question_id == question.id))
        db.delete(question)
    db.delete(term)
    db.commit()


@app.get("/api/terms/random", response_model=RandomTermRead)
def get_random_term(db: Session = Depends(get_db)) -> RandomTermRead:
    """Случайный термин для генерации раунда вместе с относящимся к нему вопросом."""
    term = db.scalar(select(Term).order_by(func.random()).limit(1))
    if term is None:
        raise HTTPException(status_code=404, detail="Словарь терминов пуст")
    question = db.scalar(select(Question).where(Question.correct_answer == term.word))
    return RandomTermRead(
        id=term.id,
        word=term.word,
        hint=term.hint,
        question=question.text if question is not None else None,
    )


@app.get("/api/crossword", response_model=CrosswordRead)
def get_crossword(
    count: int = Query(default=8, ge=2, le=20),
    guessed: list[int] = Query(default=[]),
    missed: list[int] = Query(default=[]),
    db: Session = Depends(get_db),
) -> CrosswordRead:
    """Кроссворд с приоритетом слов по итогам викторины.

    guessed/missed — id угаданных и проваленных терминов викторины.
    Сначала берутся слова, не игравшие в викторине, затем слова с ошибками,
    затем угаданные. Не все выбранные слова могут пересечься: размещается
    максимум из них.
    """
    terms = [
        {"id": t.id, "word": t.word, "hint": t.hint}
        for t in db.scalars(select(Term)).all()
    ]
    if not terms:
        raise HTTPException(status_code=404, detail="Словарь терминов пуст")
    return CrosswordRead(**generate_crossword(sample_terms(terms, count, guessed, missed)))


def _client_ip(request: Request) -> str:
    """IP клиента: X-Real-IP от nginx, иначе адрес соединения."""
    return request.headers.get("X-Real-IP") or (request.client.host if request.client else "")


@app.post("/api/games", response_model=GameCreatedRead)
def save_game(
    payload: GameQuizCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> GameCreatedRead:
    """Сохраняет отчёт викторины после каждого раунда (публично).

    Без session_id создаёт сессию (IP и User-Agent снимаются на сервере),
    с session_id — обновляет итоги и заменяет слова викторины.
    """
    if payload.session_id is not None:
        session = db.get(GameSession, payload.session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Игровая сессия не найдена")
    else:
        session = GameSession(
            ip=_client_ip(request),
            user_agent=(request.headers.get("User-Agent") or "")[:255] or None,
            user_id=user.id if user is not None else None,
        )
        db.add(session)
        db.flush()
    session.quiz_total = payload.total
    session.quiz_guessed = payload.guessed
    session.quiz_missed = payload.missed
    session.quiz_seconds = payload.seconds
    db.execute(delete(GameWord).where(GameWord.session_id == session.id, GameWord.block == "quiz"))
    for w in payload.words:
        db.add(GameWord(
            session_id=session.id, block="quiz", term_id=w.term_id, word=w.word,
            correct=w.correct, attempts_used=w.attempts_used, seconds=w.seconds,
        ))
    db.commit()
    return GameCreatedRead(id=session.id)


@app.post("/api/games/{session_id}/crossword", response_model=GameSessionRead)
def finish_crossword(
    session_id: int,
    payload: GameCrosswordCreate,
    db: Session = Depends(get_db),
) -> GameSessionRead:
    """Дозаписывает итог кроссворда в игровую сессию (публично)."""
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Игровая сессия не найдена")
    if session.crossword_total is not None:
        raise HTTPException(status_code=409, detail="Кроссворд уже записан")
    session.crossword_total = payload.total
    session.crossword_solved = payload.solved
    session.crossword_revealed = payload.revealed
    session.crossword_seconds = payload.seconds
    session.finished_at = datetime.now(timezone.utc)
    for w in payload.words:
        db.add(GameWord(
            session_id=session.id, block="crossword", term_id=w.term_id,
            word=w.word, correct=w.solved,
        ))
    db.commit()
    db.refresh(session)
    return GameSessionRead.from_model(session)


@app.post("/api/games/test", response_model=GameCreatedRead)
def save_test(
    payload: GameTestCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> GameCreatedRead:
    """Сохраняет отчёт о тесте по статистике отдельной сессией (публично)."""
    session = GameSession(
        ip=_client_ip(request),
        user_agent=(request.headers.get("User-Agent") or "")[:255] or None,
        user_id=user.id if user is not None else None,
        test_total=payload.total,
        test_correct=payload.correct,
        test_seconds=payload.seconds,
        finished_at=datetime.now(timezone.utc),
    )
    db.add(session)
    db.flush()
    for w in payload.words:
        db.add(GameWord(
            session_id=session.id, block="test", word=w.word,
            correct=w.correct, seconds=w.seconds,
        ))
    db.commit()
    return GameCreatedRead(id=session.id)


@app.get("/api/games", response_model=list[GameSessionRead])
def list_games(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> list[GameSessionRead]:
    """Список игровых сессий, новые сверху (только админ)."""
    sessions = db.scalars(
        select(GameSession).order_by(GameSession.created_at.desc(), GameSession.id.desc()).limit(limit)
    ).all()
    return [GameSessionRead.from_model(s) for s in sessions]


@app.get("/api/games/{session_id}", response_model=GameSessionDetail)
def get_game(
    session_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> GameSessionDetail:
    """Игровая сессия с результатами по словам (только админ)."""
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Игровая сессия не найдена")
    data = GameSessionRead.from_model(session).model_dump()
    return GameSessionDetail(**data, words=[GameWordRead.model_validate(w) for w in session.words])


@app.get("/api/questions", response_model=list[QuestionRead])
def list_questions(
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[QuestionRead]:
    """Список вопросов, опционально с фильтром по категории."""
    stmt = select(Question)
    if category is not None:
        stmt = stmt.where(Question.category == category)
    questions = db.scalars(stmt).all()
    return [QuestionRead.from_model(q) for q in questions]


@app.get("/api/questions/{question_id}", response_model=QuestionRead)
def get_question(question_id: int, db: Session = Depends(get_db)) -> QuestionRead:
    """Один вопрос по id."""
    question = db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Вопрос не найден")
    return QuestionRead.from_model(question)


@app.post("/api/users", response_model=UserRead, status_code=201)
def create_user(payload: UserCreate, db: Session = Depends(get_db)) -> User:
    """Регистрация игрока (роль player); имя должно быть уникальным."""
    exists = db.scalar(select(User).where(User.username == payload.username))
    if exists is not None:
        raise HTTPException(status_code=409, detail="Username уже занят")
    role = db.scalar(select(Role).where(Role.name == "player"))
    user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/api/answers", response_model=AnswerRead, status_code=201)
def create_answer(payload: AnswerCreate, db: Session = Depends(get_db)) -> Answer:
    """Принимает ответ, сверяет с правильным и сохраняет в БД."""
    user = db.get(User, payload.user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    question = db.get(Question, payload.question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Вопрос не найден")
    answer = Answer(
        user_id=payload.user_id,
        question_id=payload.question_id,
        is_correct=payload.answer == question.correct_answer,
    )
    db.add(answer)
    db.commit()
    db.refresh(answer)
    return answer


@app.get("/api/users/{user_id}/stats", response_model=UserStatsRead)
def get_user_stats(user_id: int, db: Session = Depends(get_db)) -> UserStatsRead:
    """Статистика пользователя: количество ответов и процент правильных."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    total = db.scalar(select(func.count(Answer.id)).where(Answer.user_id == user_id)) or 0
    correct = (
        db.scalar(
            select(func.count(Answer.id)).where(
                Answer.user_id == user_id, Answer.is_correct.is_(True)
            )
        )
        or 0
    )
    correct_percent = round(correct / total * 100, 2) if total else 0.0
    return UserStatsRead(
        user_id=user_id,
        total_answers=total,
        correct_answers=correct,
        correct_percent=correct_percent,
    )

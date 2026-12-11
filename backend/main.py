"""FastAPI-приложение викторины по статистике."""

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from crossword import generate_crossword, sample_terms
from database import Base, engine, get_db
from models import Answer, Question, Term, User
from schemas import (
    AnswerCreate,
    AnswerRead,
    CrosswordRead,
    QuestionRead,
    RandomTermRead,
    TermRead,
    UserCreate,
    UserRead,
    UserStatsRead,
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Создаёт таблицы БД при старте приложения."""
    Base.metadata.create_all(bind=engine)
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


@app.get("/api/terms", response_model=list[TermRead])
def list_terms(db: Session = Depends(get_db)) -> list[Term]:
    """Список всех терминов словаря."""
    return list(db.scalars(select(Term)).all())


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
    db: Session = Depends(get_db),
) -> CrosswordRead:
    """Кроссворд из случайных терминов словаря.

    Не все выбранные слова могут пересечься: размещается максимум из них.
    """
    terms = [
        {"id": t.id, "word": t.word, "hint": t.hint}
        for t in db.scalars(select(Term)).all()
    ]
    if not terms:
        raise HTTPException(status_code=404, detail="Словарь терминов пуст")
    return CrosswordRead(**generate_crossword(sample_terms(terms, count)))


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
    """Регистрация пользователя по username; имя должно быть уникальным."""
    exists = db.scalar(select(User).where(User.username == payload.username))
    if exists is not None:
        raise HTTPException(status_code=409, detail="Username уже занят")
    user = User(username=payload.username)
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

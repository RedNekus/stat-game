"""Pydantic-схемы для API викторины."""

import json
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from models import Question


class UserCreate(BaseModel):
    """Тело запроса на регистрацию пользователя."""

    username: str = Field(min_length=1, max_length=64)


class UserRead(BaseModel):
    """Пользователь в ответах API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    created_at: datetime


class TermRead(BaseModel):
    """Термин статистики в ответах API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    word: str
    hint: str


class RandomTermRead(TermRead):
    """Случайный термин вместе с текстом относящегося к нему вопроса."""

    question: str | None = None


class CrosswordWordRead(BaseModel):
    """Слово кроссворда: позиция, направление и номер подсказки."""

    id: int
    number: int
    word: str
    hint: str
    row: int
    col: int
    direction: str  # "across" | "down"


class CrosswordRead(BaseModel):
    """Сетка кроссворда: размеры поля и размещённые слова."""

    rows: int
    cols: int
    words: list[CrosswordWordRead]


class QuestionRead(BaseModel):
    """Вопрос викторины; options_json раскрывается в список options."""

    id: int
    text: str
    options: list[str]
    correct_answer: str
    explanation: str
    category: str
    difficulty: str

    @classmethod
    def from_model(cls, question: Question) -> "QuestionRead":
        """Собирает схему из ORM-модели, декодируя JSON вариантов ответа."""
        return cls(
            id=question.id,
            text=question.text,
            options=json.loads(question.options_json),
            correct_answer=question.correct_answer,
            explanation=question.explanation,
            category=question.category,
            difficulty=question.difficulty,
        )


class AnswerCreate(BaseModel):
    """Тело запроса на отправку ответа."""

    user_id: int
    question_id: int
    answer: str = Field(min_length=1)


class AnswerRead(BaseModel):
    """Сохранённый ответ в ответах API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    question_id: int
    is_correct: bool
    answered_at: datetime


class UserStatsRead(BaseModel):
    """Статистика пользователя по ответам."""

    user_id: int
    total_answers: int
    correct_answers: int
    correct_percent: float

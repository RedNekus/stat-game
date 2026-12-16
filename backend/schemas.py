"""Pydantic-схемы для API викторины."""

import json
import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from models import GameSession, Question


class UserCreate(BaseModel):
    """Тело запроса на регистрацию пользователя."""

    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def _check_password(cls, value: str) -> str:
        """bcrypt 5.x не принимает пароли длиннее 72 байт."""
        if len(value.encode()) > 72:
            raise ValueError("Пароль слишком длинный (максимум 72 байта)")
        return value


class UserRead(BaseModel):
    """Пользователь в ответах API; role — имя роли."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: str
    created_at: datetime

    @field_validator("role", mode="before")
    @classmethod
    def _role_name(cls, value: object) -> object:
        """Из ORM-объекта Role берёт имя роли."""
        return getattr(value, "name", value)


class LoginRequest(BaseModel):
    """Тело запроса на вход."""

    username: str
    password: str


class TokenRead(BaseModel):
    """JWT-токен и данные вошедшего пользователя."""

    access_token: str
    token_type: str = "bearer"
    user: UserRead


class UsernameChange(BaseModel):
    """Смена логина: новый username и текущий пароль для подтверждения."""

    username: str = Field(min_length=1, max_length=64)
    current_password: str


class PasswordChange(BaseModel):
    """Смена пароля: текущий пароль и новый пароль."""

    current_password: str
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _check_password(cls, value: str) -> str:
        """bcrypt 5.x не принимает пароли длиннее 72 байт."""
        if len(value.encode()) > 72:
            raise ValueError("Пароль слишком длинный (максимум 72 байта)")
        return value


class SettingsRead(BaseModel):
    """Настройки игры: слова викторины/кроссворда, тест и A/B-симулятор.

    Диапазоны A/B подобраны так, чтобы генерация сценариев была возможна
    при любой комбинации (значимость успевает наступить до лимита дней).
    """

    quiz_words: int = Field(ge=2, le=20)
    crossword_words: int = Field(ge=2, le=20)
    test_questions: int = Field(ge=4, le=20)
    ab_users_per_day: int = Field(ge=150, le=500)
    ab_max_days: int = Field(ge=12, le=30)
    ab_min_decision_day: int = Field(ge=2, le=5)


class TermCreate(BaseModel):
    """Новый термин словаря: одно слово заглавными русскими буквами + определение."""

    word: str = Field(min_length=2, max_length=64)
    hint: str = Field(min_length=1, max_length=500)

    @field_validator("word")
    @classmethod
    def _check_word(cls, value: str) -> str:
        """Нормализует слово и проверяет формат (круг букв не работает с пробелами)."""
        word = value.strip().upper()
        if not re.fullmatch(r"[А-ЯЁ]{2,64}", word):
            raise ValueError("Слово: 2–64 заглавные русские буквы, без пробелов и цифр")
        return word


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


class GameWordQuiz(BaseModel):
    """Слово викторины в отчёте клиента: результат, попытки, секунды."""

    term_id: int | None = None
    word: str = Field(min_length=1, max_length=64)
    correct: bool
    attempts_used: int | None = Field(default=None, ge=0, le=3)
    seconds: int | None = Field(default=None, ge=0, le=3600)


class GameQuizCreate(BaseModel):
    """Кумулятивный отчёт о викторине (публичный, игра без логина).

    Шлётся после каждого раунда: без session_id создаёт сессию,
    с session_id — обновляет итоги и заменяет слова викторины.
    """

    session_id: int | None = None
    total: int = Field(ge=1, le=20)
    guessed: int = Field(ge=0, le=20)
    missed: int = Field(ge=0, le=20)
    seconds: int | None = Field(default=None, ge=0, le=86400)
    words: list[GameWordQuiz] = Field(min_length=1)


class GameWordCrossword(BaseModel):
    """Слово кроссворда в отчёте клиента: разгадано ли самостоятельно."""

    term_id: int | None = None
    word: str = Field(min_length=1, max_length=64)
    solved: bool


class GameCrosswordCreate(BaseModel):
    """Отчёт о завершённом кроссворде; дозаписывает игровую сессию."""

    total: int = Field(ge=2, le=20)
    solved: int = Field(ge=0, le=20)
    revealed: int = Field(ge=0, le=20)
    seconds: int | None = Field(default=None, ge=0, le=86400)
    words: list[GameWordCrossword] = Field(min_length=2)


class GameWordTest(BaseModel):
    """Задание теста в отчёте клиента: название, результат, секунды."""

    word: str = Field(min_length=1, max_length=64)
    correct: bool
    seconds: int | None = Field(default=None, ge=0, le=3600)


class GameTestCreate(BaseModel):
    """Отчёт о пройденном тесте по статистике (публичный).

    Тест — отдельная игровая сессия: создаётся целиком по завершении,
    слова block="test" — снимки названий заданий.
    """

    total: int = Field(ge=1, le=20)
    correct: int = Field(ge=0, le=20)
    seconds: int | None = Field(default=None, ge=0, le=86400)
    words: list[GameWordTest] = Field(min_length=1)


class GameCreatedRead(BaseModel):
    """Id созданной игровой сессии."""

    id: int


class GameSessionRead(BaseModel):
    """Игровая сессия в ответах API (без деталей по словам)."""

    id: int
    ip: str
    user_agent: str | None
    user_id: int | None
    username: str | None
    created_at: datetime
    finished_at: datetime | None
    quiz_total: int
    quiz_guessed: int
    quiz_missed: int
    quiz_seconds: int | None
    crossword_total: int | None
    crossword_solved: int | None
    crossword_revealed: int | None
    crossword_seconds: int | None
    test_total: int | None
    test_correct: int | None
    test_seconds: int | None

    @classmethod
    def from_model(cls, session: GameSession) -> "GameSessionRead":
        """Собирает схему из ORM-модели, подставляя username владельца."""
        return cls(
            id=session.id,
            ip=session.ip,
            user_agent=session.user_agent,
            user_id=session.user_id,
            username=session.user.username if session.user is not None else None,
            created_at=session.created_at,
            finished_at=session.finished_at,
            quiz_total=session.quiz_total,
            quiz_guessed=session.quiz_guessed,
            quiz_missed=session.quiz_missed,
            quiz_seconds=session.quiz_seconds,
            crossword_total=session.crossword_total,
            crossword_solved=session.crossword_solved,
            crossword_revealed=session.crossword_revealed,
            crossword_seconds=session.crossword_seconds,
            test_total=session.test_total,
            test_correct=session.test_correct,
            test_seconds=session.test_seconds,
        )


class GameWordRead(BaseModel):
    """Результат по слову игровой сессии."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    block: str
    term_id: int | None
    word: str
    correct: bool
    attempts_used: int | None
    seconds: int | None


class GameSessionDetail(GameSessionRead):
    """Игровая сессия с результатами по каждому слову."""

    words: list[GameWordRead]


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

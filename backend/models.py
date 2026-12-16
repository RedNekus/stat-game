"""ORM-модели SQLAlchemy: роли, пользователи, термины, вопросы, ответы, настройки."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


def _utcnow() -> datetime:
    """Текущее время в UTC (timezone-aware)."""
    return datetime.now(timezone.utc)


class Role(Base):
    """Роль пользователя: admin (настройки и словарь) или player (игра)."""

    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(32), unique=True, index=True)

    users: Mapped[list["User"]] = relationship(back_populates="role")


class User(Base):
    """Пользователь с bcrypt-хэшем пароля и ролью."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(128), default="")
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    role: Mapped["Role"] = relationship(back_populates="users")
    answers: Mapped[list["Answer"]] = relationship(back_populates="user")


class Term(Base):
    """Термин статистики с определением (словарь для генерации раундов)."""

    __tablename__ = "terms"

    id: Mapped[int] = mapped_column(primary_key=True)
    word: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    hint: Mapped[str] = mapped_column(Text)


class Question(Base):
    """Вопрос викторины; варианты ответов хранятся как JSON-строка."""

    __tablename__ = "questions"

    id: Mapped[int] = mapped_column(primary_key=True)
    text: Mapped[str] = mapped_column(Text)
    options_json: Mapped[str] = mapped_column(Text)
    correct_answer: Mapped[str] = mapped_column(String(255))
    explanation: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(64), index=True, default="Общее")
    difficulty: Mapped[str] = mapped_column(String(16), default="easy")

    answers: Mapped[list["Answer"]] = relationship(back_populates="question")


class Setting(Base):
    """Настройка игры (key-value): quiz_words, crossword_words, test_questions, ab_*."""

    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(255))


class GameSession(Base):
    """Игровая сессия: итоги викторины, кроссворда и теста, IP и клиент.

    Создаётся по завершении викторины; кроссворд дозаписывается отдельно
    (finished_at), поэтому сессия без кроссворда тоже сохраняется.
    Тест по статистике — отдельная сессия (test_*), создаётся целиком.
    """

    __tablename__ = "game_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    ip: Mapped[str] = mapped_column(String(64), default="")
    user_agent: Mapped[str | None] = mapped_column(String(255))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    quiz_total: Mapped[int] = mapped_column(default=0)
    quiz_guessed: Mapped[int] = mapped_column(default=0)
    quiz_missed: Mapped[int] = mapped_column(default=0)
    quiz_seconds: Mapped[int | None]
    crossword_total: Mapped[int | None]
    crossword_solved: Mapped[int | None]
    crossword_revealed: Mapped[int | None]
    crossword_seconds: Mapped[int | None]
    test_total: Mapped[int | None]
    test_correct: Mapped[int | None]
    test_seconds: Mapped[int | None]

    user: Mapped["User | None"] = relationship()
    words: Mapped[list["GameWord"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", order_by="GameWord.id"
    )


class GameWord(Base):
    """Результат по слову/заданию в сессии: quiz, crossword или test.

    word — снимок слова (для теста — название задания) на момент игры;
    term_id обнуляется при удалении термина, у заданий теста он None.
    """

    __tablename__ = "game_words"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("game_sessions.id", ondelete="CASCADE"), index=True
    )
    block: Mapped[str] = mapped_column(String(16))  # "quiz" | "crossword" | "test"
    term_id: Mapped[int | None] = mapped_column(ForeignKey("terms.id", ondelete="SET NULL"))
    word: Mapped[str] = mapped_column(String(64))
    correct: Mapped[bool] = mapped_column(default=False)
    attempts_used: Mapped[int | None]
    seconds: Mapped[int | None]

    session: Mapped["GameSession"] = relationship(back_populates="words")


class Answer(Base):
    """Ответ пользователя на вопрос с отметкой правильности."""

    __tablename__ = "answers"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id"), index=True)
    is_correct: Mapped[bool] = mapped_column(default=False)
    answered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    user: Mapped["User"] = relationship(back_populates="answers")
    question: Mapped["Question"] = relationship(back_populates="answers")

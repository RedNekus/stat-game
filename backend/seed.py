"""Начальное заполнение БД терминами и вопросами по ним.

Словарь терминов хранится здесь (frontend/js/data.js удалён).
На каждый термин генерируется вопрос «Какому термину соответствует определение …?»
с четырьмя вариантами ответа.
Запуск: python seed.py (идемпотентно: добавляются только отсутствующие термины и вопросы).
"""

import json

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from database import Base, SessionLocal, engine
from models import Question, Term

CATEGORY = "Термины статистики"


def get_terms() -> list[dict[str, str]]:
    """Словарь терминов статистики — единственный источник данных для игры."""
    return [
        {"word": "МОДА", "hint": "Наиболее часто встречающееся значение признака"},
        {"word": "МЕДИАНА", "hint": "Значение, делящее упорядоченный ряд наблюдений пополам"},
        {"word": "ДИСПЕРСИЯ", "hint": "Средний квадрат отклонений от среднего"},
        {
            "word": "РАСПРЕДЕЛЕНИЕ",
            "hint": "Соответствие между значениями величины и их вероятностями (частотами)",
        },
        {"word": "СРЕДНЕЕ", "hint": "Сумма значений, делённая на их число"},
        {"word": "МОМЕНТ", "hint": "Числовая характеристика распределения"},
        {
            "word": "ВЫБОРКА",
            "hint": "Множество объектов, отобранных из генеральной совокупности для исследования",
        },
        {
            "word": "КВАРТИЛЬ",
            "hint": "Значение, делящее упорядоченный ряд наблюдений на четыре равные части",
        },
        {"word": "ГИСТОГРАММА", "hint": "Столбчатая диаграмма частот распределения признака"},
        {"word": "КОРРЕЛЯЦИЯ", "hint": "Статистическая взаимосвязь двух или более величин"},
        {"word": "ВЕРОЯТНОСТЬ", "hint": "Мера возможности наступления случайного события"},
        {"word": "КВАНТИЛЬ", "hint": "Значение, ниже которого лежит заданная доля наблюдений ряда"},
    ]


def build_question(term: dict[str, str], terms: list[dict[str, str]], index: int) -> Question:
    """Собирает вопрос по термину: определение -> термин, 4 варианта ответа."""
    count = len(terms)
    distractors = [terms[(index + k) % count]["word"] for k in range(1, 4)]
    pos = index % 4
    options = distractors[:pos] + [term["word"]] + distractors[pos:]
    return Question(
        text=f"Какому термину соответствует определение: «{term['hint']}»?",
        options_json=json.dumps(options, ensure_ascii=False),
        correct_answer=term["word"],
        explanation=f"{term['word']} — {term['hint'].lower()}.",
        category=CATEGORY,
        difficulty="easy",
    )


def seed_terms(db: Session) -> int:
    """Добавляет термины, которых ещё нет в таблице terms; возвращает число добавленных."""
    existing = set(db.scalars(select(Term.word)).all())
    new_terms = [Term(word=t["word"], hint=t["hint"]) for t in get_terms() if t["word"] not in existing]
    db.add_all(new_terms)
    db.commit()
    return len(new_terms)


def seed_questions(db: Session) -> int:
    """Добавляет вопросы для терминов, у которых их ещё нет; возвращает число добавленных."""
    terms = get_terms()
    existing = set(db.scalars(select(Question.correct_answer)).all())
    new_questions = [
        build_question(term, terms, i)
        for i, term in enumerate(terms)
        if term["word"] not in existing
    ]
    db.add_all(new_questions)
    db.commit()
    return len(new_questions)


def main() -> None:
    """Создаёт таблицы и дозаполняет БД терминами и вопросами по ним."""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        added_terms = seed_terms(db)
        added_questions = seed_questions(db)
    print(f"Добавлено терминов: {added_terms}, вопросов: {added_questions}")


if __name__ == "__main__":
    main()

"""Генерация кроссворда: выборка терминов и размещение слов с пересечениями.

Сетка строится жадно: первое слово ложится горизонтально, каждое следующее —
перпендикулярно уже размещённым через общую букву. Делается несколько попыток
с разным порядком слов; выбирается вариант с наибольшим числом размещённых
слов, при равенстве — более компактный.
"""

import random

BUILD_ATTEMPTS = 40

Grid = dict[tuple[int, int], str]


def sample_terms(
    terms: list[dict],
    count: int,
    guessed: list[int] | None = None,
    missed: list[int] | None = None,
) -> list[dict]:
    """Выборка до count терминов с приоритетом по итогам викторины.

    Сначала слова, не игравшие в викторине, затем слова с ошибками (missed),
    затем угаданные (guessed); внутри каждой группы порядок случайный.
    Без результатов викторины выборка полностью случайная.
    """
    missed_ids = set(missed or [])
    guessed_ids = set(guessed or []) - missed_ids
    played_ids = guessed_ids | missed_ids
    unseen = [t for t in terms if t["id"] not in played_ids]
    wrong = [t for t in terms if t["id"] in missed_ids]
    right = [t for t in terms if t["id"] in guessed_ids]
    ordered = (
        random.sample(unseen, len(unseen))
        + random.sample(wrong, len(wrong))
        + random.sample(right, len(right))
    )
    return ordered[:count]


def _cells(word: str, row: int, col: int, direction: str) -> list[tuple[int, int]]:
    """Координаты клеток слова в порядке его букв."""
    dr, dc = (0, 1) if direction == "across" else (1, 0)
    return [(row + dr * i, col + dc * i) for i in range(len(word))]


def _area(cells: list[tuple[int, int]]) -> int:
    """Площадь ограничивающего прямоугольника набора клеток."""
    rows = [r for r, _ in cells]
    cols = [c for _, c in cells]
    return (max(rows) - min(rows) + 1) * (max(cols) - min(cols) + 1)


def _can_place(grid: Grid, word: str, row: int, col: int, direction: str) -> int | None:
    """Число пересечений, если размещение допустимо, иначе None.

    Правила: занятая клетка — только та же буква (пересечение); пустая клетка
    не должна касаться других слов поперёк; клетки до начала и после конца
    слова свободны (слова не сливаются в одну строку).
    """
    dr, dc = (0, 1) if direction == "across" else (1, 0)
    if (row - dr, col - dc) in grid:
        return None
    if (row + dr * len(word), col + dc * len(word)) in grid:
        return None
    crossings = 0
    for (r, c), ch in zip(_cells(word, row, col, direction), word):
        if (r, c) in grid:
            if grid[(r, c)] != ch:
                return None
            crossings += 1
        else:
            if direction == "across":
                if (r - 1, c) in grid or (r + 1, c) in grid:
                    return None
            else:
                if (r, c - 1) in grid or (r, c + 1) in grid:
                    return None
    return crossings


def _best_placement(grid: Grid, placed: list[dict], word: str) -> tuple[int, int, str] | None:
    """Лучшее размещение слова: больше пересечений, затем компактнее сетка."""
    candidates: list[tuple[int, int, int, int, str]] = []
    for p in placed:
        direction = "down" if p["direction"] == "across" else "across"
        for r, c in _cells(p["word"], p["row"], p["col"], p["direction"]):
            for j, ch in enumerate(word):
                if ch != grid[(r, c)]:
                    continue
                row, col = (r, c - j) if direction == "across" else (r - j, c)
                crossings = _can_place(grid, word, row, col, direction)
                if not crossings:
                    continue
                area = _area(list(grid) + _cells(word, row, col, direction))
                candidates.append((crossings, -area, row, col, direction))
    if not candidates:
        return None
    best_score = max((c[0], c[1]) for c in candidates)
    best = [c for c in candidates if (c[0], c[1]) == best_score]
    _, _, row, col, direction = random.choice(best)
    return row, col, direction


def _try_build(terms: list[dict]) -> list[dict]:
    """Одна попытка построения: длинные слова раньше, остальные — жадно."""
    order = random.sample(terms, len(terms))
    order.sort(key=lambda t: len(t["word"]), reverse=True)
    first = order[0]
    placed = [{**first, "row": 0, "col": 0, "direction": "across"}]
    grid: Grid = dict(zip(_cells(first["word"], 0, 0, "across"), first["word"]))
    for term in order[1:]:
        spot = _best_placement(grid, placed, term["word"])
        if spot is None:
            continue
        row, col, direction = spot
        placed.append({**term, "row": row, "col": col, "direction": direction})
        grid.update(zip(_cells(term["word"], row, col, direction), term["word"]))
    return placed


def _finalize(placed: list[dict]) -> dict:
    """Сдвигает сетку к (0, 0), нумерует слова и считает размеры поля."""
    min_row = min(p["row"] for p in placed)
    min_col = min(p["col"] for p in placed)
    for p in placed:
        p["row"] -= min_row
        p["col"] -= min_col
    starts = sorted({(p["row"], p["col"]) for p in placed})
    numbers = {pos: i + 1 for i, pos in enumerate(starts)}
    words = [{**p, "number": numbers[(p["row"], p["col"])]} for p in placed]
    words.sort(key=lambda w: (w["number"], w["direction"]))
    all_cells = [pos for p in placed for pos in _cells(p["word"], p["row"], p["col"], p["direction"])]
    return {
        "rows": max(r for r, _ in all_cells) + 1,
        "cols": max(c for _, c in all_cells) + 1,
        "words": words,
    }


def generate_crossword(terms: list[dict], attempts: int = BUILD_ATTEMPTS) -> dict:
    """Кроссворд {rows, cols, words} из терминов {id, word, hint}.

    Не все слова обязательно пересекаются: возвращается лучшая попытка,
    число размещённых слов может быть меньше числа переданных терминов.
    """
    if not terms:
        raise ValueError("Словарь терминов пуст")
    best: list[dict] = []
    best_key = (0, 0)
    for _ in range(attempts):
        placed = _try_build(terms)
        cells = [pos for p in placed for pos in _cells(p["word"], p["row"], p["col"], p["direction"])]
        key = (len(placed), -_area(cells))
        if key > best_key:
            best, best_key = placed, key
        if len(placed) == len(terms):
            break
    return _finalize(best)
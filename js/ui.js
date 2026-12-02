// ===== ИНТЕРФЕЙС (DOM). Только здесь работаем с документом. =====
// Шаги 7–10. Сейчас — заглушки.

window.UI = (() => {

  // Задача 1 (заглушка). Отрисовать круг с буквами в контейнере.
  // Сейчас: фиксированный набор из 6 букв, позиции — заглушка (равномерно по кругу,
  // без случайности). Позже: буквы будут приходить параметром letters (массив 4–7),
  // порядок — случайный (shuffle), углы рассчитываются по индексу.
  // TODO(задача 2): renderLetterWheel(container, letters) — 4..7 букв, случайное расположение.
  function renderLetterWheel(container) {
    const LETTERS = ["Д", "И", "С", "П", "Е", "Р"]; // заглушка: дисперсия
    const R = 90;   // радиус круга, px
    const CX = 110; // центр x
    const CY = 110; // центр y
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "letter-wheel";
    wrap.style.position = "relative";
    wrap.style.width = CX * 2 + "px";
    wrap.style.height = CY * 2 + "px";
    LETTERS.forEach((ch, i) => {
      const angle = (2 * Math.PI * i) / LETTERS.length - Math.PI / 2; // заглушка: без random
      const el = document.createElement("span");
      el.textContent = ch;
      el.style.position = "absolute";
      el.style.left = CX + R * Math.cos(angle) - 15 + "px";
      el.style.top = CY + R * Math.sin(angle) - 15 + "px";
      wrap.appendChild(el);
    });
    container.appendChild(wrap);
    return wrap;
  }

  // Шаг 7. Отрисовать сетку кроссворда в контейнере #board.
  function renderGrid(crossword) {
    // TODO(шаг 7)
    throw new Error("not implemented: renderGrid");
  }

  // Шаг 8. Отрисовать пул букв в контейнере #pool.
  function renderPool(pool) {
    // TODO(шаг 8)
    throw new Error("not implemented: renderPool");
  }

  // Шаг 9. Навесить обработчики кликов: выбор буквы из пула,
  // выбор клетки/направления, удаление последней буквы.
  function bindEvents() {
    // TODO(шаг 9)
    throw new Error("not implemented: bindEvents");
  }

  // Шаг 10. Отправить собранное слово на проверку (Game.checkWord),
  // подсветить результат, обновить доску (Game.evaluateBoard).
  function submitWord() {
    // TODO(шаг 10)
    throw new Error("not implemented: submitWord");
  }

  return { renderLetterWheel, renderGrid, renderPool, bindEvents, submitWord };
})();

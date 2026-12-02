// ===== ИНТЕРФЕЙС (DOM). Только здесь работаем с документом. =====
// Шаги 7–10. Сейчас — заглушки.

window.UI = (() => {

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

  return { renderGrid, renderPool, bindEvents, submitWord };
})();

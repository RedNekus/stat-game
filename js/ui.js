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
    container.innerHTML = "";

    // Контейнер-круг. Размер НЕ задаём в пикселях: width наследуется от родителя,
    // aspect-ratio держит форму круга, все позиции — в % (адаптив под любой экран/DPI).
    const wrap = document.createElement("div");
    wrap.className = "letter-wheel";
    wrap.style.position = "relative";
    wrap.style.width = "100%";
    wrap.style.aspectRatio = "1 / 1";

    const R_PCT = 40;   // радиус окружности в % от размера контейнера
    const SIZE_PCT = 18; // примерный размер буквы в % (для центрирования)

    LETTERS.forEach((ch, i) => {
      const angle = (2 * Math.PI * i) / LETTERS.length - Math.PI / 2; // заглушка: без random
      const x = 50 + R_PCT * Math.cos(angle); // % от ширины
      const y = 50 + R_PCT * Math.sin(angle); // % от высоты
      const el = document.createElement("span");
      el.textContent = ch;
      el.style.position = "absolute";
      el.style.left = x + "%";
      el.style.top = y + "%";
      el.style.transform = "translate(-50%, -50%)"; // центрируем букву по точке на окружности
      el.style.fontSize = SIZE_PCT + "%";           // масштаб шрифта от размера круга не работает через %, поэтому ниже
      wrap.appendChild(el);
    });

    // Шрифт привязываем к размеру контейнера через ResizeObserver (работает на любом DPI/экране).
    const setSize = () => {
      const px = wrap.clientWidth;
      wrap.querySelectorAll("span").forEach((s) => {
        s.style.fontSize = Math.max(16, px * 0.14) + "px";
      });
    };
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(setSize).observe(wrap);
    } else {
      window.addEventListener("resize", setSize);
    }
    setSize();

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

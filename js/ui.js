// ===== ИНТЕРФЕЙС (DOM). Только здесь работаем с документом. =====
// Шаги 7–10. Сейчас — заглушки.

window.UI = (() => {

  // Круг букв в контейнере.
  // letters — массив букв (4–7). Если не передан — берём пул LETTER_POOL и
  // случайно выбираем 4–7 букв. Порядок всегда перемешивается через Game.shuffle.
  // Повторный вызов перерисовывает круг с новыми случайными буквами.
  const LETTER_POOL = ["Д","И","С","П","Е","Р","А","О","В","К","Т","М","Н","Б","У","Я","Г","Л","Ь","З","Ф","Ы","Х","Ш","Ю","Ц","Ч","Й","Э","Ж","Ё"];

  function randomLetters() {
    const count = 4 + Math.floor(Math.random() * 4); // 4..7
    const pool = window.Game ? Game.shuffle(LETTER_POOL) : LETTER_POOL.slice();
    return pool.slice(0, count);
  }

  function renderLetterWheel(container, letters) {
    const LETTERS = window.Game
      ? Game.shuffle(letters && letters.length ? letters : randomLetters())
      : (letters && letters.length ? letters.slice() : randomLetters());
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
      el.className = "letter";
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
      wrap.querySelectorAll("span.letter").forEach((s) => {
        s.style.fontSize = Math.max(16, px * 0.14) + "px";
      });
    };
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(setSize).observe(wrap);
    } else {
      window.addEventListener("resize", setSize);
    }
    setSize();

    // Кнопка-значок в центре круга: клик => перемешать круг (новые случайные буквы).
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "wheel-refresh";
    refresh.textContent = "⟳";
    refresh.setAttribute("aria-label", "Перемешать буквы");
    refresh.style.position = "absolute";
    refresh.style.left = "50%";
    refresh.style.top = "50%";
    refresh.style.transform = "translate(-50%, -50%)";
    refresh.style.borderRadius = "50%";
    refresh.style.cursor = "pointer";
    refresh.addEventListener("click", (e) => {
      e.stopPropagation();
      renderLetterWheel(container); // повторный вызов: новые буквы, новый порядок
    });
    wrap.appendChild(refresh);

    container.appendChild(wrap);
    connectLetters(wrap); // сразу включаем соединение букв линией
    return wrap;
  }

  // Соединение букв линией ПОКА ЗАЖАТА кнопка мыши / палец на экране (Pointer Events).
  // Модель как в Word Games:
  //  - линия идёт за курсором («резиновый» хвост), точка ставится только на букве;
  //  - каждую букву можно взять только ОДИН раз (повторно не добавляется);
  //  - возврат назад по предыдущей букве снимает последнюю точку;
  //  - ОТПУСТИЛИ кнопку/палец => линии пропадают (это временная подсказка),
  //    и только в этот момент выбранное слово выводится в console.log.
  function connectLetters(container) {
    const NS = "http://www.w3.org/2000/svg";

    // SVG-оверлей: растянут на весь контейнер, координаты viewBox 0..100 совпадают
    // с процентами позиций букв => адаптивно под любой размер/DPI.
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.position = "absolute";
    svg.style.inset = "0";
    svg.style.width = "100%";
    svg.style.height = "100%";
    svg.style.pointerEvents = "none"; // буквы должны ловить события сами
    container.appendChild(svg);

    const polyline = document.createElementNS(NS, "polyline");
    polyline.setAttribute("fill", "none");
    polyline.setAttribute("stroke", "#4a6cf7");
    polyline.setAttribute("stroke-width", "2");
    polyline.setAttribute("stroke-linecap", "round");
    polyline.setAttribute("stroke-linejoin", "round");
    svg.appendChild(polyline);

    // Не даём браузеру перехватывать палец (скролл/выделение текста).
    container.style.touchAction = "none";

    let selected = []; // [{el, x, y}] — выбранные буквы по порядку (текущий жест)
    let word = "";     // собранное слово текущего жеста (для console.log)
    let dragging = false;

    // Центр буквы в координатах viewBox (0..100), без привязки к пикселям.
    function letterPoint(el) {
      const r = el.getBoundingClientRect();
      const c = container.getBoundingClientRect();
      return {
        x: ((r.left + r.width / 2 - c.left) / c.width) * 100,
        y: ((r.top + r.height / 2 - c.top) / c.height) * 100,
      };
    }

    function redraw(cursor) {
      const pts = selected.map((s) => `${s.x},${s.y}`);
      if (cursor) pts.push(`${cursor.x},${cursor.y}`); // «резиновый» конец линии за курсором
      polyline.setAttribute("points", pts.join(" "));
    }

    // Координата указателя в системе viewBox (0..100).
    function cursorPoint(e) {
      const c = container.getBoundingClientRect();
      return {
        x: ((e.clientX - c.left) / c.width) * 100,
        y: ((e.clientY - c.top) / c.height) * 100,
      };
    }

    // Какая буква под указателем (элементы под курсором, игнорируем сам круг).
    function letterUnder(e) {
      for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
        if (el.classList && el.classList.contains("letter")) {
          return el;
        }
      }
      return null;
    }

    // Пересобрать строку слова из выбранных букв.
    function syncWord() {
      word = selected.map((s) => s.el.textContent).join("");
    }

    function handleMove(e) {
      if (!dragging) return;
      const el = letterUnder(e);
      if (el) {
        const last = selected[selected.length - 1];
        if (last && last.el === el) {
          // та же буква — ничего не делаем
        } else {
          const prev = selected[selected.length - 2];
          if (prev && prev.el === el) {
            // Возврат назад: убираем последнюю точку и её сегмент.
            selected.pop();
          } else if (!selected.some((s) => s.el === el)) {
            // Новая буква: добавляем вершину линии (повторно букву взять нельзя).
            const p = letterPoint(el);
            selected.push({ el, x: p.x, y: p.y });
          }
          // если буква уже в середине цепочки — игнорируем
          syncWord();
        }
      }
      // Линия всегда тянется за курсором, пока кнопка зажата.
      redraw(cursorPoint(e));
    }

    container.addEventListener("pointerdown", (e) => {
      const el = letterUnder(e);
      if (!el) return;
      dragging = true;
      container.setPointerCapture(e.pointerId); // ведём палец/мышь, не отрывая, даже вне букв
      const p = letterPoint(el);
      selected.push({ el, x: p.x, y: p.y });
      syncWord();
      redraw(cursorPoint(e));
      e.preventDefault();
    });

    container.addEventListener("pointermove", handleMove);

    const finish = () => {
      if (!dragging) return;
      dragging = false;
      // Отпустили кнопку/палец: временная линия исчезает...
      polyline.setAttribute("points", "");
      selected = [];
      // ...а результат выводим в консоль (позже здесь будет проверка слова).
      console.log("Слово:", word);
    };
    container.addEventListener("pointerup", finish);
    container.addEventListener("pointercancel", finish);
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

  return { renderLetterWheel, connectLetters, renderGrid, renderPool, bindEvents, submitWord };
})();

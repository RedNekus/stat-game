import { useRef } from "react";

const R_PCT = 40; // радиус окружности букв в % от размера контейнера

// Круг букв. Генерация и перемешивание разделены:
//  - новые буквы приходят из пропсов (раунд создаёт редьюсер);
//  - кнопка ⟳ только перемешивает текущий набор (onShuffle).
// Жест (Pointer Events): линия тянется за курсором пока кнопка зажата,
// буква берётся один раз, возврат назад снимает последнюю точку;
// выбранные буквы подсвечиваются цветом линии (класс selected);
// выбор ограничен maxLetters (длина слова — число ячеек);
// onSelectionChange(word) обновляет предпросмотр в ячейках на лету;
// по отпускании линии исчезают, а слово уходит в onWord(word).
export default function LetterWheel({ letters, active, maxLetters, onShuffle, onWord, onSelectionChange }) {
  const wrapRef = useRef(null);
  const lineRef = useRef(null);
  // Состояние жеста — в ref, чтобы не перерисовывать компонент на каждое движение.
  const gesture = useRef({ dragging: false, selected: [], word: "" });

  // Центр буквы в координатах viewBox (0..100).
  function letterPoint(el) {
    const r = el.getBoundingClientRect();
    const c = wrapRef.current.getBoundingClientRect();
    return {
      x: ((r.left + r.width / 2 - c.left) / c.width) * 100,
      y: ((r.top + r.height / 2 - c.top) / c.height) * 100,
    };
  }

  function cursorPoint(e) {
    const c = wrapRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - c.left) / c.width) * 100,
      y: ((e.clientY - c.top) / c.height) * 100,
    };
  }

  function letterUnder(e) {
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (el.classList && el.classList.contains("letter")) return el;
    }
    return null;
  }

  function redraw(cursor) {
    const g = gesture.current;
    const pts = g.selected.map((s) => `${s.x},${s.y}`);
    if (cursor) pts.push(`${cursor.x},${cursor.y}`);
    lineRef.current.setAttribute("points", pts.join(" "));
  }

  function handleDown(e) {
    if (!active) return;
    const el = letterUnder(e);
    if (!el) return;
    const g = gesture.current;
    g.dragging = true;
    wrapRef.current.setPointerCapture(e.pointerId);
    const p = letterPoint(el);
    el.classList.add("selected");
    g.selected = [{ el, x: p.x, y: p.y }];
    g.word = el.textContent;
    onSelectionChange(g.word);
    redraw(cursorPoint(e));
    e.preventDefault();
  }

  function handleMove(e) {
    const g = gesture.current;
    if (!g.dragging) return;
    const el = letterUnder(e);
    if (el) {
      const last = g.selected[g.selected.length - 1];
      if (!(last && last.el === el)) {
        const prev = g.selected[g.selected.length - 2];
        if (prev && prev.el === el) {
          // Возврат назад: убираем последнюю точку.
          g.selected.pop().el.classList.remove("selected");
        } else if (!g.selected.some((s) => s.el === el) && g.selected.length < maxLetters) {
          const p = letterPoint(el);
          el.classList.add("selected");
          g.selected.push({ el, x: p.x, y: p.y });
        }
        g.word = g.selected.map((s) => s.el.textContent).join("");
        onSelectionChange(g.word);
      }
    }
    redraw(cursorPoint(e));
  }

  function finish() {
    const g = gesture.current;
    if (!g.dragging) return;
    g.dragging = false;
    lineRef.current.setAttribute("points", "");
    const word = g.word;
    g.selected.forEach((s) => s.el.classList.remove("selected"));
    g.selected = [];
    g.word = "";
    onWord(word);
  }

  return (
    <div
      className="letter-wheel"
      ref={wrapRef}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {letters.map((ch, i) => {
        const angle = (2 * Math.PI * i) / letters.length - Math.PI / 2;
        const x = 50 + R_PCT * Math.cos(angle);
        const y = 50 + R_PCT * Math.sin(angle);
        return (
          <span key={i} className="letter" style={{ left: `${x}%`, top: `${y}%` }}>
            {ch}
          </span>
        );
      })}
      <button
        type="button"
        className="wheel-refresh"
        aria-label="Перемешать буквы"
        onClick={(e) => {
          e.stopPropagation();
          onShuffle();
        }}
      >
        ⟳
      </button>
      <svg className="wheel-line" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline
          ref={lineRef}
          fill="none"
          stroke="#4a6cf7"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

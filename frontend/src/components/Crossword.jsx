import { useEffect, useMemo, useRef, useState } from "react";

// Кроссворд: сетка из слов с сервера ({ rows, cols, words }).
// Ввод букв с автопереходом вдоль слова, Backspace — шаг назад,
// стрелки — переход между клетками, клик — выбор клетки
// (повторный клик на пересечении меняет направление).
// Верное слово подсвечивается зелёным; «Показать ответы» открывает
// остальные слова жёлтым и завершает блок.
const LETTER_RE = /^[a-zа-яё]$/i;

function wordKeys(w) {
  return Array.from(w.word, (_, i) =>
    `${w.row + (w.direction === "down" ? i : 0)},${w.col + (w.direction === "across" ? i : 0)}`,
  );
}

export default function Crossword({ data, onNewGame, onDone }) {
  const [values, setValues] = useState({});
  const [active, setActive] = useState(null);
  const [dir, setDir] = useState("across");
  const [revealed, setRevealed] = useState(false);
  const [solvedBeforeReveal, setSolvedBeforeReveal] = useState(null);
  const inputs = useRef({});
  const doneReported = useRef(false);

  // Клетки поля: key "r,c" -> { letter, words: [индексы слов], number }.
  const cellMap = useMemo(() => {
    const m = new Map();
    data.words.forEach((w, wi) => {
      wordKeys(w).forEach((key, i) => {
        const cell = m.get(key) || { letter: w.word[i], words: [], number: null };
        cell.words.push(wi);
        if (i === 0) cell.number = w.number;
        m.set(key, cell);
      });
    });
    return m;
  }, [data]);

  const solved = data.words.map((w) => wordKeys(w).every((key, i) => values[key] === w.word[i]));
  const allSolved = solved.every(Boolean);
  const done = allSolved || revealed;

  const activeKey = active ? `${active.row},${active.col}` : null;
  const activeCell = activeKey ? cellMap.get(activeKey) : null;
  // Активное слово: по текущему направлению, иначе единственное слово клетки.
  const activeWord = activeCell
    ? activeCell.words.find((wi) => data.words[wi].direction === dir) ?? activeCell.words[0]
    : null;
  const inWord = new Set(activeWord !== null ? wordKeys(data.words[activeWord]) : []);

  useEffect(() => {
    if (activeKey) inputs.current[activeKey]?.focus();
  }, [activeKey]);

  // Отчёт о завершении один раз: какие слова разгаданы самостоятельно
  // (при «Показать ответы» — только разгаданные до открытия).
  useEffect(() => {
    if (!done || doneReported.current) return;
    doneReported.current = true;
    onDone?.({
      words: data.words.map((w, i) => ({
        term_id: w.id,
        word: w.word,
        solved: revealed ? solvedBeforeReveal.has(i) : solved[i],
      })),
    });
  }, [done, revealed, solvedBeforeReveal, solved, data.words, onDone]);

  function setCell(key, ch) {
    setValues((prev) => ({ ...prev, [key]: ch }));
  }

  function wordOf(key) {
    const cell = cellMap.get(key);
    if (!cell) return null;
    return cell.words.find((wi) => data.words[wi].direction === dir) ?? cell.words[0];
  }

  // Соседняя клетка вдоль активного слова (step = ±1) или null.
  function stepInWord(key, step) {
    const wi = wordOf(key);
    if (wi === null) return null;
    const keys = wordKeys(data.words[wi]);
    return keys[keys.indexOf(key) + step] ?? null;
  }

  function typeLetter(key, ch) {
    setCell(key, ch);
    const next = stepInWord(key, 1);
    if (next) {
      const [r, c] = next.split(",").map(Number);
      setActive({ row: r, col: c });
    }
  }

  // Стрелки: ближайшая клетка поля в данном направлении.
  function move(dr, dc) {
    if (!active) return;
    let r = active.row + dr;
    let c = active.col + dc;
    while (r >= 0 && r < data.rows && c >= 0 && c < data.cols) {
      if (cellMap.has(`${r},${c}`)) {
        setActive({ row: r, col: c });
        return;
      }
      r += dr;
      c += dc;
    }
  }

  function handleKeyDown(e, key) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case "ArrowRight": e.preventDefault(); setDir("across"); move(0, 1); return;
      case "ArrowLeft":  e.preventDefault(); setDir("across"); move(0, -1); return;
      case "ArrowDown":  e.preventDefault(); setDir("down"); move(1, 0); return;
      case "ArrowUp":    e.preventDefault(); setDir("down"); move(-1, 0); return;
      case "Backspace": {
        e.preventDefault();
        if (values[key]) {
          setCell(key, "");
          return;
        }
        const prev = stepInWord(key, -1);
        if (prev) {
          const [r, c] = prev.split(",").map(Number);
          setActive({ row: r, col: c });
          setCell(prev, "");
        }
        return;
      }
      case "Delete": e.preventDefault(); setCell(key, ""); return;
    }
    if (e.key.length === 1 && LETTER_RE.test(e.key)) {
      e.preventDefault();
      typeLetter(key, e.key.toUpperCase());
    }
  }

  // Fallback для мобильной клавиатуры/IME: берём последний введённый символ.
  function handleChange(e, key) {
    const ch = e.target.value.slice(-1);
    if (LETTER_RE.test(ch)) typeLetter(key, ch.toUpperCase());
  }

  function selectCell(r, c) {
    const key = `${r},${c}`;
    const cell = cellMap.get(key);
    if (activeKey === key && cell.words.length > 1) {
      setDir((d) => (d === "across" ? "down" : "across"));
    } else {
      setActive({ row: r, col: c });
      if (!cell.words.some((wi) => data.words[wi].direction === dir)) {
        setDir(data.words[cell.words[0]].direction);
      }
    }
    inputs.current[key]?.focus();
  }

  function selectWord(w) {
    setDir(w.direction);
    setActive({ row: w.row, col: w.col });
  }

  function reveal() {
    setSolvedBeforeReveal(new Set(solved.flatMap((s, i) => (s ? [i] : []))));
    const filled = {};
    cellMap.forEach((cell, key) => {
      filled[key] = cell.letter;
    });
    setValues(filled);
    setRevealed(true);
  }

  // Расцветка клетки: зелёная — все её слова разгаданы, жёлтая — открыта.
  function cellState(cell) {
    if (revealed) {
      return cell.words.every((wi) => solvedBeforeReveal.has(wi)) ? "solved" : "revealed";
    }
    return cell.words.every((wi) => solved[wi]) ? "solved" : "";
  }

  const message = allSolved && !revealed
    ? { text: "Кроссворд разгадан! Молодец!", kind: "success" }
    : revealed
      ? {
          text: `Показаны ответы. Разгадано самостоятельно: ${solvedBeforeReveal.size} из ${data.words.length}.`,
          kind: solvedBeforeReveal.size === data.words.length ? "success" : "fail",
        }
      : { text: "", kind: "" };

  const clueList = (direction) =>
    data.words
      .map((w, wi) => ({ ...w, wi }))
      .filter((w) => w.direction === direction)
      .map((w) => (
        <li key={w.id}>
          <button
            type="button"
            className={solved[w.wi] || (revealed && solvedBeforeReveal.has(w.wi)) ? "cw-clue solved" : "cw-clue"}
            onClick={() => selectWord(w)}
          >
            {w.number}. {w.hint}
          </button>
        </li>
      ));

  return (
    <>
      <div className="cw-scroll">
        <div className="cw-grid" style={{ gridTemplateColumns: `repeat(${data.cols}, 2rem)` }}>
          {Array.from({ length: data.rows * data.cols }, (_, i) => {
            const r = Math.floor(i / data.cols);
            const c = i % data.cols;
            const key = `${r},${c}`;
            const cell = cellMap.get(key);
            if (!cell) return <span key={key} className="cw-blank" />;
            const state = cellState(cell);
            const cls = [
              "cw-cell",
              inWord.has(key) ? "in-word" : "",
              state,
              key === activeKey ? "active" : "",
            ].filter(Boolean).join(" ");
            return (
              <div key={key} className={cls} onClick={() => selectCell(r, c)}>
                {cell.number && <span className="cw-number">{cell.number}</span>}
                <input
                  ref={(el) => { inputs.current[key] = el; }}
                  value={values[key] || ""}
                  maxLength={1}
                  readOnly={done}
                  aria-label={`Строка ${r + 1}, столбец ${c + 1}`}
                  onFocus={() => {
                    if (activeKey !== key) setActive({ row: r, col: c });
                  }}
                  onKeyDown={(e) => handleKeyDown(e, key)}
                  onChange={(e) => handleChange(e, key)}
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="cw-clues">
        <div>
          <h3>По горизонтали</h3>
          <ul>{clueList("across")}</ul>
        </div>
        <div>
          <h3>По вертикали</h3>
          <ul>{clueList("down")}</ul>
        </div>
      </div>

      <div className={message.kind ? `round-message ${message.kind}` : "round-message"}>
        {message.text}
      </div>

      <div className="cw-actions">
        {!done && (
          <button type="button" onClick={reveal}>Показать ответы</button>
        )}
        {done && (
          <button type="button" onClick={onNewGame}>Новая игра</button>
        )}
      </div>
    </>
  );
}
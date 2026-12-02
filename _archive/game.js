// ===== Логика игры: сетка-кроссворд + пул букв =====
window.Game = (() => {
  const ALPHABET = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // --- Автогенерация кроссворда из списка терминов ---------------------------
  // Алгоритм: первое слово кладём горизонтально, каждое следующее пытаемся
  // пересечь с уже размещёнными по общей букве. Если не удалось — пропускаем.
  function generateCrossword(terms, opts = {}) {
    const maxWords = opts.maxWords || 8;
    const triesPerWord = opts.triesPerWord || 400;
    // перетасовка внутри групп по длине: длинные сначала, но с разнообразием
    const list = terms.slice();
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    list.sort((a, b) => b.word.length - a.word.length); // устойчивая сортировка сохраняет перемешивание в группах равной длины

    const cells = new Map();          // "r,c" -> буква
    const words = [];                 // {word,r,c,dir,term}
    const key = (r, c) => r + "," + c;
    const inBounds = (r, c) => Math.abs(r) < 30 && Math.abs(c) < 30;

    const canPlace = (w, r, c, dir) => {
      let touches = 0;
      for (let i = 0; i < w.length; i++) {
        const rr = dir === "h" ? r : r + i;
        const cc = dir === "h" ? c + i : c;
        if (!inBounds(rr, cc)) return null;
        const cur = cells.get(key(rr, cc));
        if (cur !== undefined) {
          if (cur !== w[i]) return null;   // конфликт букв
          touches++;
        } else {
          // соседние клетки не должны образовывать лишние склейки
          const n1 = cells.get(key(rr + (dir === "h" ? 1 : 0), cc + (dir === "h" ? 0 : 1)));
          const n2 = cells.get(key(rr - (dir === "h" ? 1 : 0), cc - (dir === "h" ? 0 : 1)));
          if (n1 !== undefined || n2 !== undefined) return null;
        }
      }
      return touches;
    };

    const place = (t, r, c, dir) => {
      for (let i = 0; i < t.word.length; i++) {
        const rr = dir === "h" ? r : r + i;
        const cc = dir === "h" ? c + i : c;
        cells.set(key(rr, cc), t.word[i]);
      }
      words.push({ word: t.word, r, c, dir, term: t });
    };

    // первое слово
    place(list[0], 0, 0, "h");

    for (let wi = 1; wi < list.length && words.length < maxWords; wi++) {
      const t = list[wi];
      let done = false;
      for (let tr = 0; tr < triesPerWord && !done; tr++) {
        const pi = Math.floor(Math.random() * t.word.length);      // позиция буквы в новом слове
        const ch = t.word[pi];
        // все занятые клетки с этой буквой
        const spots = [...cells.entries()].filter(([, v]) => v === ch);
        if (!spots.length) continue;
        const [k] = spots[Math.floor(Math.random() * spots.length)];
        const [r0, c0] = k.split(",").map(Number);
        // направление существующего слова, проходящего через клетку (r0,c0)
        const covers = (w, rr, cc) => {
          if (w.dir === "h") return w.r === rr && cc >= w.c && cc < w.c + w.word.length;
          return w.c === cc && rr >= w.r && rr < w.r + w.word.length;
        };
        const dirNew = words.find(w => covers(w, r0, c0))?.dir;
        const dir = dirNew === "h" ? "v" : "h";                    // перпендикулярно
        const r = dir === "v" ? r0 - pi : r0;
        const c = dir === "h" ? c0 - pi : c0;
        if (canPlace(t.word, r, c, dir) !== null) {
          place(t, r, c, dir);
          done = true;
        }
      }
    }

    // нормализуем координаты к положительным
    const minR = Math.min(...words.map(w => w.r));
    const minC = Math.min(...words.map(w => w.c));
    words.forEach(w => { w.r -= minR; w.c -= minC; });
    const rows = Math.max(...words.map(w => w.dir === "v" ? w.r + w.word.length - 1 : w.r)) + 1;
    const cols = Math.max(...words.map(w => w.dir === "h" ? w.c + w.word.length - 1 : w.c)) + 1;
    return { words, cells, rows, cols };
  }

  // --- Состояние партии ------------------------------------------------------
  function newGame(terms, opts = {}) {
    const target = Math.min(opts.maxWords || 8, terms.length);
    let cw = generateCrossword(terms, opts);
    // если слов получилось мало — пробуем ещё несколько раз (алгоритм случайный)
    for (let attempt = 0; attempt < 30 && cw.words.length < Math.min(6, target); attempt++) {
      const alt = generateCrossword(terms, opts);
      if (alt.words.length > cw.words.length) cw = alt;
    }
    const pool = [];
    cw.words.forEach(w => w.word.split("").forEach(ch => pool.push(ch)));
    for (let i = 0; i < (opts.noise ?? 5); i++)
      pool.push(ALPHABET[Math.floor(Math.random() * ALPHABET.length)]);
    shuffle(pool);

    return {
      cw,
      pool,                                        // [{ch, used:false}]
      poolItems: pool.map(ch => ({ ch, used: false })),
      slots: cw.words.map(w => Array(w.word.length).fill(null)), // индексы пула
      solved: cw.words.map(() => false),
      selectedWord: 0,
      score: 0,
      hintsUsed: 0,
    };
  }

  const wordAt = (g, wi, pos) => g.cw.words[wi].word[pos];
  const isComplete = (g, wi) => g.slots[wi].every(s => s !== null);

  function checkWord(g, wi) {
    const w = g.cw.words[wi];
    return g.slots[wi].every((poolIdx, pos) => poolIdx !== null && g.poolItems[poolIdx].ch === w.word[pos]);
  }

  function solveWord(g, wi) {          // «подсказка»: автозаполнение слова
    const w = g.cw.words[wi];
    // освобождаем текущие
    g.slots[wi].forEach((pi, pos) => {
      if (pi !== null) { g.poolItems[pi].used = false; g.slots[wi][pos] = null; }
    });
    const letters = w.word.split("");
    const picked = [];
    for (const ch of letters) {
      const idx = g.poolItems.findIndex((p, i) => p.ch === ch && !p.used && !picked.includes(i));
      if (idx === -1) return false;
      picked.push(idx);
    }
    picked.forEach((idx, pos) => { g.poolItems[idx].used = true; g.slots[wi][pos] = idx; });
    g.solved[wi] = true;
    g.hintsUsed++;
    return true;
  }

  return { newGame, generateCrossword, checkWord, isComplete, solveWord, shuffle };
})();

// ===== UI и игровой цикл =====
(() => {
  let G = null;               // состояние партии
  let cursor = 0;             // активная позиция в выбранном слове

  const $ = id => document.getElementById(id);
  const board = $("board"), poolEl = $("pool"), listEl = $("wordList");

  function toast(msg, cls = "") {
    const t = $("toast");
    t.textContent = msg;
    t.className = "show " + cls;
    clearTimeout(toast._h);
    toast._h = setTimeout(() => (t.className = ""), 2200);
  }

  function termsForLevel() {
    const lv = +$("level").value;
    return lv === 0 ? window.TERMS : window.TERMS.filter(t => t.level === lv);
  }

  function start() {
    G = window.Game.newGame(termsForLevel(), { maxWords: 8 });
    cursor = firstEmptySlot();
    renderAll();
  }

  function firstEmptySlot() {
    const i = G.slots[G.selectedWord].findIndex(s => s === null);
    return i === -1 ? 0 : i;
  }

  // --- отрисовка -------------------------------------------------------------
  function renderAll() { renderBoard(); renderPool(); renderList(); renderHint(); renderStats(); }

  function renderBoard() {
    const { words, rows, cols } = G.cw;
    const wmap = new Map();  // "r,c" -> [{wi,pos}]
    words.forEach((w, wi) => {
      for (let pos = 0; pos < w.word.length; pos++) {
        const r = w.dir === "h" ? w.r : w.r + pos;
        const c = w.dir === "h" ? w.c + pos : w.c;
        const k = r + "," + c;
        if (!wmap.has(k)) wmap.set(k, []);
        wmap.get(k).push({ wi, pos });
      }
    });

    board.innerHTML = "";
    const grid = document.createElement("div");
    grid.className = "grid";
    grid.style.gridTemplateColumns = `repeat(${cols}, var(--cell))`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = r + "," + c;
        const cell = document.createElement("div");
        const refs = wmap.get(k);
        if (!refs) { cell.className = "cell empty"; grid.appendChild(cell); continue; }

        const selRef = refs.find(x => x.wi === G.selectedWord);
        const isSelCell = !!selRef;
        const ref = selRef || refs[0];
        const poolIdx = G.slots[ref.wi][ref.pos];
        const letter = poolIdx !== null ? G.poolItems[poolIdx].ch : "";

        cell.className = "cell slot" + (poolIdx !== null ? " filled" : "") +
          (G.solved[ref.wi] ? " correct" : "") +
          (isSelCell && !G.solved[ref.wi] ? " active" : "");
        cell.textContent = letter;
        cell.dataset.wi = ref.wi;
        cell.dataset.pos = ref.pos;

        // номер слова у стартовых клеток
        const isStart = refs.some(x => {
          const w = words[x.wi];
          return w.r === r && w.c === c;
        });
        if (isStart) {
          const num = document.createElement("span");
          num.className = "num";
          num.textContent = words.findIndex(w => w.r === r && w.c === c) + 1;
          cell.appendChild(num);
        }
        grid.appendChild(cell);
      }
    }
    board.appendChild(grid);
  }

  function renderPool() {
    poolEl.innerHTML = "";
    G.poolItems.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "tile";
      b.textContent = p.ch;
      b.disabled = p.used;
      b.onclick = () => placeLetter(i);
      poolEl.appendChild(b);
    });
  }

  function renderList() {
    listEl.innerHTML = "";
    G.cw.words.forEach((w, wi) => {
      const li = document.createElement("li");
      li.textContent = w.term.display ? `${w.term.display} (${w.word.length})` : `_____ (${w.word.length})`;
      if (G.solved[wi]) li.className = "done";
      else if (wi === G.selectedWord) li.className = "sel";
      li.onclick = () => { if (!G.solved[wi]) { G.selectedWord = wi; cursor = firstEmptySlot(); renderAll(); } };
      listEl.appendChild(li);
    });
  }

  function renderHint() {
    const w = G.cw.words[G.selectedWord];
    $("wordHint").textContent = w.term.hint;
    $("wordMeta").textContent = `Длина: ${w.word.length} · ${w.dir === "h" ? "горизонтально" : "вертикально"} · уровень ${w.term.level}`;
  }

  function renderStats() {
    $("score").textContent = G.score;
    $("solvedCount").textContent = `${G.solved.filter(Boolean).length}/${G.cw.words.length}`;
  }

  // --- действия игрока ---------------------------------------------------------
  function placeLetter(poolIdx) {
    if (G.solved[G.selectedWord] || G.poolItems[poolIdx].used) return;
    const wi = G.selectedWord, slots = G.slots[wi];
    let pos = cursor;
    if (slots[pos] !== null) { pos = slots.findIndex(s => s === null); if (pos === -1) return; }
    slots[pos] = poolIdx;
    G.poolItems[poolIdx].used = true;
    cursor = Math.min(pos + 1, slots.length - 1);

    if (slots.every(s => s !== null)) evaluateWord();
    else renderAll();
  }

  function evaluateWord() {
    const wi = G.selectedWord;
    if (window.Game.checkWord(G, wi)) {
      G.solved[wi] = true;
      const bonus = G.cw.words[wi].term.level * 10;
      G.score += bonus;
      toast(`✅ Верно! +${bonus}`, "");
      if (G.solved.every(Boolean)) {
        setTimeout(() => toast(`🏆 Кроссворд собран! Итог: ${G.score} очков`, "win"), 600);
      }
      selectNextUnsolved();
    } else {
      toast("❌ Не то слово — буквы вернутся в набор", "bad");
      // подсветить ошибки и вернуть буквы
      flashWrong(wi);
      G.slots[wi].forEach((pi, i) => { if (pi !== null) G.poolItems[pi].used = false; G.slots[wi][i] = null; });
      cursor = 0;
    }
    renderAll();
  }

  function flashWrong(wi) {
    const cells = board.querySelectorAll(`.cell[data-wi='${wi}']`);
    cells.forEach(c => c.classList.add("wrong"));
  }

  function selectNextUnsolved() {
    const next = G.solved.findIndex(s => !s);
    G.selectedWord = next === -1 ? G.selectedWord : next;
    cursor = next === -1 ? 0 : firstEmptySlot();
  }

  function clearWord() {
    const wi = G.selectedWord;
    if (G.solved[wi]) return;
    G.slots[wi].forEach((pi, i) => { if (pi !== null) G.poolItems[pi].used = false; G.slots[wi][i] = null; });
    cursor = 0;
    renderAll();
  }

  function hint() {
    const wi = G.selectedWord;
    if (G.solved[wi]) return;
    if (window.Game.solveWord(G, wi)) {
      G.score = Math.max(0, G.score - 5);
      toast("💡 Подсказка использована (−5)", "");
      selectNextUnsolved();
      renderAll();
    } else {
      toast("Недостаточно букв — начните новую игру", "bad");
    }
  }

  // выбор клетки кликом
  board.addEventListener("click", e => {
    const cell = e.target.closest(".cell.slot");
    if (!cell) return;
    const wi = +cell.dataset.wi, pos = +cell.dataset.pos;
    if (G.solved[wi]) return;
    G.selectedWord = wi;
    cursor = pos;
    renderAll();
  });

  // клавиатура: Enter — проверить/продолжить, Backspace — убрать букву
  document.addEventListener("keydown", e => {
    if (!G) return;
    const wi = G.selectedWord;
    if (e.key === "Backspace") {
      const slots = G.slots[wi];
      let pos = cursor;
      if (slots[pos] === null) pos = slots.map((s, i) => [s, i]).reverse().find(([s]) => s !== null)?.[1] ?? -1;
      if (pos >= 0 && slots[pos] !== null && !G.solved[wi]) {
        G.poolItems[slots[pos]].used = false; slots[pos] = null; cursor = pos; renderAll();
      }
      e.preventDefault();
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      cursor = Math.max(0, Math.min(G.slots[wi].length - 1, cursor + (e.key === "ArrowRight" ? 1 : -1)));
      renderAll();
    }
  });

  $("newGame").onclick = start;
  $("level").onchange = start;
  $("clearWord").onclick = clearWord;
  $("hintBtn").onclick = hint;

  start();
})();

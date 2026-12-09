// ===== ЧИСТАЯ ЛОГИКА ИГРЫ (без DOM и браузера) =====
// Каждый шаг плана = одна функция ниже. Сейчас все — заглушки.
// Реализовывать по одной, строго по порядку из README.

window.Game = (() => {

  // Шаг 1. Перемешать массив (алгоритм Фишера–Йетса). Возвращает новый массив.
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Генерация раунда: случайный термин с сервера (API.getRandomTerm) →
  // его буквы, перемешанные, и вопрос, относящийся к термину.
  // Отдельное действие от перемешивания: вызывается только для новой игры.
  async function generateLetters() {
    const term = await API.getRandomTerm();
    return {
      letters: shuffle(Array.from(term.word.toUpperCase())),
      question: term.question || term.hint,
    };
  }

  // Шаг 2. Выбрать `count` терминов для раунда (случайно, но с ограничением
  // по длине слов, чтобы кроссворд был собираемым). Возвращает массив терминов.
  function pickTerms(terms, count) {
    // TODO(шаг 2)
    throw new Error("not implemented: pickTerms");
  }

  // Шаг 3. Раскладка слов кроссвордом: первое слово горизонтально,
  // каждое следующее пересекается с уже размещёнными по общей букве.
  // Возвращает { cells: Map<"r,c", letter>, words: [{word, r, c, dir, hint}] }
  function generateCrossword(terms, opts) {
    // TODO(шаг 3)
    throw new Error("not implemented: generateCrossword");
  }

  // Шаг 4. Пул букв для раунда: все буквы слов-ответов + обманные буквы,
  // перемешанные. Возвращает массив символов.
  function makeLetterPool(words) {
    // TODO(шаг 4)
    throw new Error("not implemented: makeLetterPool");
  }

  // Шаг 5. Проверка собранного игроком слова (регистронезависимо).
  // Возвращает true/false.
  function checkWord(input, answer) {
    // TODO(шаг 5)
    throw new Error("not implemented: checkWord");
  }

  // Шаг 6. Оценка состояния доски: какие слова решены, сколько осталось.
  // Возвращает { solved: [...], remaining: [...] }
  function evaluateBoard(state) {
    // TODO(шаг 6)
    throw new Error("not implemented: evaluateBoard");
  }

  return { shuffle, generateLetters, pickTerms, generateCrossword, makeLetterPool, checkWord, evaluateBoard };
})();

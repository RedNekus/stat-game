// ===== ЧИСТАЯ ЛОГИКА ИГРЫ (без DOM и браузера) =====
// Состояние сессии описано редьюсером: React хранит его через useReducer.
// Слово уходит из пула только после завершения раунда (угадано или 3 ошибки).
// Потраченные попытки сохраняются за словом: «Новая игра» посреди раунда
// оставляет слово в пуле, и при повторной выдаче попытки продолжаются.

export const MAX_ATTEMPTS = 3;
export const ROUND_SECONDS = 30;
// Для слов не длиннее DECOY_MAX_LENGTH добавляем лишние буквы-помехи.
export const DECOY_MAX_LENGTH = 8;
export const DECOY_COUNT = 3;
const ALPHABET = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";

// Перемешать массив (алгоритм Фишера–Йетса). Возвращает новый массив.
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Проверка собранного игроком слова (регистронезависимо).
export function checkWord(input, answer) {
  return input.trim().toUpperCase() === answer.trim().toUpperCase();
}

// Вопрос раунда по термину — тот же формат, что в backend/seed.py.
export function buildQuestion(term) {
  return `Какому термину соответствует определение: «${term.hint}»?`;
}

// Буквы раунда: буквы слова + помехи для коротких слов, перемешанные.
export function makeLetters(word) {
  const letters = Array.from(word.toUpperCase());
  if (letters.length <= DECOY_MAX_LENGTH) {
    for (let i = 0; i < DECOY_COUNT; i++) {
      letters.push(ALPHABET[Math.floor(Math.random() * ALPHABET.length)]);
    }
  }
  return shuffle(letters);
}

export const initialState = {
  status: "loading", // loading | ready
  pool: [],          // термины, ещё не завершённые в этой сессии
  total: 0,
  guessed: 0,
  missed: 0,
  attempts: {},      // term.id -> оставшиеся попытки (сохраняются за словом)
  history: [],       // пройденные слова: { id, word, hint, correct }
  current: null,     // { term, letters, attemptsLeft }
  justWrong: false,  // последним действием была ошибка в текущем раунде
  timeLeft: ROUND_SECONDS, // таймер раунда; сбрасывается при каждой выдаче слова
  lossReason: null,  // "attempts" | "time"
  phase: "idle",     // idle | playing | won | lost | final | crossword
  crossword: null,   // сетка кроссворда с сервера: { rows, cols, words }
};

export function gameReducer(state, action) {
  switch (action.type) {
    case "session/loaded":
      return {
        ...initialState,
        status: "ready",
        pool: shuffle(action.terms),
        total: action.terms.length,
      };

    case "round/new": {
      // Все слова завершены — итог сессии.
      if (state.pool.length === 0) {
        return { ...state, current: null, phase: "final" };
      }
      // Слово берём из пула, но НЕ удаляем: оно станет использованным
      // только после завершения раунда. Попытки продолжаются с сохранённых.
      const term = state.pool[Math.floor(Math.random() * state.pool.length)];
      return {
        ...state,
        current: {
          term,
          letters: makeLetters(term.word),
          attemptsLeft: state.attempts[term.id] ?? MAX_ATTEMPTS,
        },
        justWrong: false,
        timeLeft: ROUND_SECONDS,
        lossReason: null,
        phase: "playing",
      };
    }

    case "crossword/loaded":
      // Второй блок: кроссворд после итога викторины.
      return { ...state, crossword: action.crossword, phase: "crossword" };

    case "round/shuffle":
      if (!state.current) return state;
      return {
        ...state,
        current: { ...state.current, letters: shuffle(state.current.letters) },
      };

    case "round/submit": {
      if (state.phase !== "playing" || !state.current || !action.word) return state;
      const { term } = state.current;
      const rest = state.pool.filter((t) => t.id !== term.id);
      const entry = { id: term.id, word: term.word, hint: term.hint };
      if (checkWord(action.word, term.word)) {
        return {
          ...state,
          pool: rest,
          guessed: state.guessed + 1,
          history: [...state.history, { ...entry, correct: true }],
          phase: "won",
        };
      }
      const attemptsLeft = state.current.attemptsLeft - 1;
      if (attemptsLeft <= 0) {
        return {
          ...state,
          pool: rest,
          missed: state.missed + 1,
          history: [...state.history, { ...entry, correct: false }],
          lossReason: "attempts",
          phase: "lost",
        };
      }
      // Ошибка, но попытки ещё есть: запоминаем их за словом.
      return {
        ...state,
        attempts: { ...state.attempts, [term.id]: attemptsLeft },
        current: { ...state.current, attemptsLeft },
        justWrong: true,
      };
    }

    case "round/tick": {
      if (state.phase !== "playing" || !state.current) return state;
      const timeLeft = state.timeLeft - 1;
      if (timeLeft > 0) {
        return { ...state, timeLeft };
      }
      // Время вышло — раунд проигран, слово уходит из пула.
      const { term } = state.current;
      return {
        ...state,
        timeLeft: 0,
        pool: state.pool.filter((t) => t.id !== term.id),
        missed: state.missed + 1,
        history: [...state.history, { id: term.id, word: term.word, hint: term.hint, correct: false }],
        lossReason: "time",
        phase: "lost",
      };
    }

    default:
      return state;
  }
}

// Сообщение раунда/сессии по состоянию: { text, kind }.
export function deriveMessage(state) {
  const { current, phase } = state;
  if (phase === "playing" && current) {
    if (state.justWrong) {
      return { text: `Попробуй ещё раз! Осталось попыток: ${current.attemptsLeft}`, kind: "error" };
    }
    if (current.attemptsLeft < MAX_ATTEMPTS) {
      return { text: `За это слово осталось попыток: ${current.attemptsLeft}`, kind: "error" };
    }
  }
  if (phase === "won") {
    return { text: "Верно!", kind: "success" };
  }
  if (phase === "lost") {
    const prefix = state.lossReason === "time" ? "Время вышло!" : "Раунд проигран.";
    return {
      text: `${prefix} ${current.term.word} — ${current.term.hint}. Удачи в следующий раз!`,
      kind: "fail",
    };
  }
  if (phase === "final") {
    const perfect = state.missed === 0;
    return {
      text:
        `Все слова закончились! Угадано: ${state.guessed} из ${state.total}. ` +
        (perfect ? "Молодец!" : "Надо ещё поучить!"),
      kind: perfect ? "success" : "fail",
    };
  }
  return { text: "", kind: "" };
}

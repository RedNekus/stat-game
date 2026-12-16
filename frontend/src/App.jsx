import { useEffect, useReducer, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { API } from "./api.js";
import { gameReducer, initialState, buildQuestion, deriveMessage } from "./game.js";
import LetterWheel from "./components/LetterWheel.jsx";
import ScoreBlock from "./components/ScoreBlock.jsx";
import CompletedWords from "./components/CompletedWords.jsx";
import AnswerCells from "./components/AnswerCells.jsx";
import Crossword from "./components/Crossword.jsx";

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  // Предпросмотр: буквы текущего жеста в ячейках (зелёные — только при победе).
  const [preview, setPreview] = useState("");
  // Настройки игры (количество слов) загружаются вместе со словарём.
  const [settings, setSettings] = useState(null);
  // Отчёт об игре: цепочка отправок, id сессии на сервере и старт кроссворда.
  const gameReportRef = useRef(null);
  const gameSessionIdRef = useRef(null);
  const lastSentRef = useRef(0);
  const crosswordStartRef = useRef(0);
  const { current, phase } = state;
  const message = deriveMessage(state);

  // Загрузка словаря и настроек один раз при старте; сессия живёт до перезагрузки страницы.
  useEffect(() => {
    Promise.all([API.getTerms(), API.getSettings()]).then(([terms, loadedSettings]) => {
      setSettings(loadedSettings);
      dispatch({ type: "session/loaded", terms, limit: loadedSettings.quiz_words });
    });
  }, []);

  // Таймер раунда: тикает только в фазе playing; редьюсер сбрасывает его
  // при каждой выдаче слова и проигрывает раунд по истечении.
  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => dispatch({ type: "round/tick" }), 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Отчёт о викторине шлётся после каждого завершённого раунда (кумулятивно:
  // сервер создаёт сессию на первом отчёте и заменяет итоги/слова на следующих).
  // Отправки сериализуются цепочкой промисов; ошибка статистики не ломает игру.
  useEffect(() => {
    if (state.history.length === 0 || state.history.length === lastSentRef.current) return;
    lastSentRef.current = state.history.length;
    gameReportRef.current = Promise.resolve(gameReportRef.current)
      .then(() => API.saveGame({
        session_id: gameSessionIdRef.current,
        total: state.total,
        guessed: state.guessed,
        missed: state.missed,
        seconds: state.history.reduce((sum, h) => sum + (h.seconds ?? 0), 0),
        words: state.history.map((h) => ({
          term_id: h.id,
          word: h.word,
          correct: h.correct,
          attempts_used: h.attemptsUsed,
          seconds: h.seconds,
        })),
      }))
      .then((created) => {
        gameSessionIdRef.current = created.id;
        return created;
      })
      .catch(() => null);
  }, [state]);

  // «Новая игра»: после итога или кроссворда — новая сессия, иначе следующий
  // раунд (незавершённое слово остаётся в пуле, попытки сохраняются за словом).
  async function handleNewGame() {
    setPreview("");
    if (phase === "final" || phase === "crossword") {
      gameReportRef.current = null;
      gameSessionIdRef.current = null;
      lastSentRef.current = 0;
      const terms = await API.getTerms();
      dispatch({ type: "session/loaded", terms, limit: settings.quiz_words });
      dispatch({ type: "round/new" });
      return;
    }
    dispatch({ type: "round/new" });
  }

  // Второй блок: кроссворд, количество слов из настроек. Передаём итоги
  // викторины: сервер сначала берёт не игравшие слова, затем слова с ошибками,
  // затем угаданные.
  async function handleCrossword() {
    const guessed = state.history.filter((h) => h.correct).map((h) => h.id);
    const missed = state.history.filter((h) => !h.correct).map((h) => h.id);
    const crossword = await API.getCrossword(settings.crossword_words, { guessed, missed });
    crosswordStartRef.current = Date.now();
    dispatch({ type: "crossword/loaded", crossword });
  }

  // Кроссворд завершён (разгадан или открыты ответы): дозаписываем сессию.
  async function handleCrosswordDone(result) {
    await gameReportRef.current; // дождаться отправки последнего раунда
    const sessionId = gameSessionIdRef.current;
    if (!sessionId) return;
    const solved = result.words.filter((w) => w.solved).length;
    API.saveCrossword(sessionId, {
      total: result.words.length,
      solved,
      revealed: result.words.length - solved,
      seconds: Math.round((Date.now() - crosswordStartRef.current) / 1000),
      words: result.words,
    }).catch(() => {});
  }

  // Вход в тест по статистике и отдельный A/B-симулятор: видны в любой фазе игры.
  const testLink = (
    <>
      <Link to="/test" className="test-link">Тест по статистике</Link>
      <Link to="/abtest" className="test-link">A/B-тест</Link>
    </>
  );

  if (state.status === "loading") {
    return <p>Загрузка…</p>;
  }

  // Приветственный экран: игра и таймер стартуют только по кнопке «Играть».
  if (phase === "idle") {
    return (
      <>
        <h1>СтатКросс</h1>
        {testLink}
        <p className="welcome-text">
          Викторина по статистике: угадай термин по определению.
          Соединяй буквы жестом, не отрывая руки. На каждое слово —
          30 секунд и 3 попытки. Слов в игре: {settings.quiz_words},
          они не повторяются. После викторины — кроссворд. Удачи!
        </p>
        <button id="start-game" type="button" onClick={() => dispatch({ type: "round/new" })}>
          Играть
        </button>
      </>
    );
  }

  // Второй блок: кроссворд после итога викторины.
  if (phase === "crossword") {
    return (
      <>
        <h1>СтатКросс</h1>
        {testLink}
        <p className="welcome-text">
          Разгадай кроссворд по определениям терминов. Клик — выбор клетки
          (повторный клик на пересечении меняет направление), стрелки — переход.
        </p>
        <Crossword data={state.crossword} onNewGame={handleNewGame} onDone={handleCrosswordDone} />
      </>
    );
  }

  return (
    <>
      <h1>СтатКросс</h1>
      {testLink}
      <p>Угадай термин по определению: соедини буквы жестом.</p>

      <ScoreBlock guessed={state.guessed} missed={state.missed} remaining={state.pool.length} />

      <CompletedWords items={state.history} />

      <button id="new-game" type="button" onClick={handleNewGame}>Новая игра</button>

      {phase === "final" && (
        <button id="start-crossword" type="button" onClick={handleCrossword}>Кроссворд</button>
      )}

      {phase === "playing" && (
        <div id="timer" className={state.timeLeft <= 10 ? "timer low" : "timer"}>
          ⏱ {state.timeLeft} с
        </div>
      )}

      {current && (
        <div id="letter-wheel">
          <LetterWheel
            letters={current.letters}
            active={phase === "playing"}
            maxLetters={current.term.word.length}
            onShuffle={() => dispatch({ type: "round/shuffle" })}
            onSelectionChange={setPreview}
            onWord={(word) => {
              setPreview("");
              dispatch({ type: "round/submit", word });
            }}
          />
        </div>
      )}

      <div id="term-question">{current ? buildQuestion(current.term) : ""}</div>

      <AnswerCells
        count={current ? current.term.word.length : 0}
        word={phase === "won" ? current.term.word : null}
        preview={phase === "playing" ? preview : ""}
      />

      <div id="round-message" className={message.kind ? `round-message ${message.kind}` : "round-message"}>
        {message.text}
      </div>
    </>
  );
}

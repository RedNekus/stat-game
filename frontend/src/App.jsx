import { useEffect, useReducer, useState } from "react";
import { API } from "./api.js";
import { gameReducer, initialState, buildQuestion, deriveMessage } from "./game.js";
import LetterWheel from "./components/LetterWheel.jsx";
import ScoreBlock from "./components/ScoreBlock.jsx";
import CompletedWords from "./components/CompletedWords.jsx";
import AnswerCells from "./components/AnswerCells.jsx";

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  // Предпросмотр: буквы текущего жеста в ячейках (зелёные — только при победе).
  const [preview, setPreview] = useState("");
  const { current, phase } = state;
  const message = deriveMessage(state);

  // Загрузка словаря один раз при старте; сессия живёт до перезагрузки страницы.
  useEffect(() => {
    API.getTerms().then((terms) => dispatch({ type: "session/loaded", terms }));
  }, []);

  // Первый раунд после загрузки словаря.
  useEffect(() => {
    if (state.status === "ready" && phase === "idle") {
      dispatch({ type: "round/new" });
    }
  }, [state.status, phase]);

  // Таймер раунда: тикает только в фазе playing; редьюсер сбрасывает его
  // при каждой выдаче слова и проигрывает раунд по истечении.
  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => dispatch({ type: "round/tick" }), 1000);
    return () => clearInterval(id);
  }, [phase]);

  // «Новая игра»: после итога — новая сессия, иначе следующий раунд
  // (незавершённое слово остаётся в пуле, попытки сохраняются за словом).
  async function handleNewGame() {
    setPreview("");
    if (phase === "final") {
      const terms = await API.getTerms();
      dispatch({ type: "session/loaded", terms });
      return;
    }
    dispatch({ type: "round/new" });
  }

  if (state.status === "loading") {
    return <p>Загрузка…</p>;
  }

  return (
    <>
      <h1>СтатКросс</h1>
      <p>Угадай термин по определению: соедини буквы жестом.</p>

      <ScoreBlock guessed={state.guessed} missed={state.missed} remaining={state.pool.length} />

      <CompletedWords items={state.history} />

      <button id="new-game" type="button" onClick={handleNewGame}>Новая игра</button>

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

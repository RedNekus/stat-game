// Отдельная страница A/B-симулятора (/abtest): одно задание, итог,
// «Пройти ещё раз». Параметры — из настроек игры; результат пишется
// в статистику как сессия с 1 заданием.

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { API } from "../api.js";
import { ABTest } from "../abTest.js";
import ABTestSimulator from "../components/ABTestSimulator.jsx";

function makeABTest(settings) {
  return new ABTest({
    usersPerDay: settings.ab_users_per_day,
    maxDays: settings.ab_max_days,
    minDecisionDay: settings.ab_min_decision_day,
  });
}

export default function ABTestPage() {
  const [settings, setSettings] = useState(null);
  const [ab, setAb] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [passed, setPassed] = useState(null);
  const [finished, setFinished] = useState(false);
  const startRef = useRef(Date.now());
  const sentRef = useRef(false);

  useEffect(() => {
    API.getSettings()
      .then((s) => {
        setSettings(s);
        setAb(makeABTest(s));
      })
      .catch((err) => setLoadError(err.message));
  }, []);

  function handleResult(ok) {
    setPassed(ok);
    if (sentRef.current) return;
    sentRef.current = true;
    const seconds = Math.round((Date.now() - startRef.current) / 1000);
    API.saveTest({
      total: 1,
      correct: ok ? 1 : 0,
      seconds,
      words: [{ word: ab.title, correct: ok, seconds }],
    }).catch(() => {});
  }

  function handleRestart() {
    setAb(makeABTest(settings));
    setPassed(null);
    setFinished(false);
    startRef.current = Date.now();
    sentRef.current = false;
  }

  if (!ab) {
    return <p>{loadError ? <span className="admin-error">{loadError}</span> : "Загрузка…"}</p>;
  }

  if (finished) {
    return (
      <>
        <h1>Симулятор A/B-теста</h1>
        <p className={passed ? "ev-verdict ok" : "ev-verdict fail"}>
          {passed ? "Задание пройдено!" : "Задание не пройдено."}
        </p>
        <button id="start-game" type="button" onClick={handleRestart}>Пройти ещё раз</button>
        <Link to="/" className="test-link">На главную</Link>
      </>
    );
  }

  return (
    <>
      <h1>Симулятор A/B-теста</h1>
      <ABTestSimulator ab={ab} onResult={handleResult} onNext={() => setFinished(true)} />
      <Link to="/" className="test-link">На главную</Link>
    </>
  );
}
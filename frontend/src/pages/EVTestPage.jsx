// Страница «Тест по статистике»: случайные вопросы разных типов
// (EV, Байес, базовая ставка, угадай параметр; количество из настроек)
// + финальное интерактивное задание — симулятор A/B-теста. Ответ → разбор → итог.
// По завершении шлёт отчёт в статистику игр (POST /api/games/test);
// ошибка отчёта не ломает тест.

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { API } from "../api.js";
import { generateStatTest } from "../evTest.js";
import ABTestSimulator from "../components/ABTestSimulator.jsx";

function makeQuestions(settings) {
  return generateStatTest(settings.test_questions, {
    usersPerDay: settings.ab_users_per_day,
    maxDays: settings.ab_max_days,
    minDecisionDay: settings.ab_min_decision_day,
  });
}

export default function EVTestPage() {
  const [settings, setSettings] = useState(null);
  const [questions, setQuestions] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]); // id выбранных вариантов по порядку
  // Секунды на каждое задание и защита от повторной отправки отчёта.
  const questionStartRef = useRef(Date.now());
  const secondsRef = useRef([]);
  const sentRef = useRef(false);

  // Вопросы генерируются после загрузки настроек игры.
  useEffect(() => {
    API.getSettings()
      .then((s) => {
        setSettings(s);
        setQuestions(makeQuestions(s));
      })
      .catch((err) => setLoadError(err.message));
  }, []);

  const done = questions !== null && index >= questions.length;

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [index]);

  function recordSeconds() {
    secondsRef.current[index] = Math.round((Date.now() - questionStartRef.current) / 1000);
  }

  // Отчёт о тесте — один раз по завершении, отдельной игровой сессией.
  useEffect(() => {
    if (!done || sentRef.current) return;
    sentRef.current = true;
    API.saveTest({
      total: questions.length,
      correct: answers.filter((a, i) => a === questions[i].correct).length,
      seconds: secondsRef.current.reduce((sum, s) => sum + (s ?? 0), 0),
      words: questions.map((q, i) => ({
        word: q.title,
        correct: answers[i] === q.correct,
        seconds: secondsRef.current[i] ?? null,
      })),
    }).catch(() => {});
  }, [done, questions, answers]);

  function handleAnswer(id) {
    if (answer !== undefined) return;
    recordSeconds();
    setAnswers([...answers, id]);
  }

  function handleRestart() {
    setQuestions(makeQuestions(settings));
    setIndex(0);
    setAnswers([]);
    secondsRef.current = [];
    sentRef.current = false;
    questionStartRef.current = Date.now();
  }

  if (!questions) {
    return <p>{loadError ? <span className="admin-error">{loadError}</span> : "Загрузка…"}</p>;
  }

  const question = questions[index];
  const answer = answers[index]; // undefined, пока вопрос не отвечен

  if (done) {
    const score = answers.filter((a, i) => a === questions[i].correct).length;
    return (
      <>
        <h1>Тест по статистике</h1>
        <p className="ev-score">
          Результат: {score} из {questions.length}
        </p>
        <p className="welcome-text">
          {score === questions.length ? "Молодец! Все решения верны." : "Надо ещё поучить! Разбери ошибки и попробуй снова."}
        </p>
        <button id="start-game" type="button" onClick={handleRestart}>Пройти ещё раз</button>
        <Link to="/" className="test-link">На главную</Link>
      </>
    );
  }

  // Финальное задание — интерактивный симулятор A/B-теста: разбор и переход
  // к итогам он обрабатывает сам, ответ записывается через onResult.
  if (question.type === "abtest") {
    return (
      <>
        <h1>Тест по статистике</h1>
        <p className="ev-progress">Задание {index + 1} из {questions.length}</p>
        <p className="ev-type">{question.title}</p>
        <ABTestSimulator
          ab={question.ab}
          onResult={(passed) => {
            recordSeconds();
            setAnswers([...answers, passed ? "pass" : "fail"]);
          }}
          onNext={() => setIndex(index + 1)}
        />
        <Link to="/" className="test-link">На главную</Link>
      </>
    );
  }

  return (
    <>
      <h1>Тест по статистике</h1>
      <p className="ev-progress">Вопрос {index + 1} из {questions.length}</p>
      <p className="ev-type">{question.title}</p>
      <p className="welcome-text">{question.text}</p>

      <div className="ev-options">
        {question.options.map((option) => {
          let className = "ev-option";
          if (answer !== undefined) {
            if (option.id === question.correct) className += " correct";
            else if (option.id === answer) className += " wrong";
          }
          return (
            <button
              key={option.id}
              type="button"
              className={className}
              disabled={answer !== undefined}
              onClick={() => handleAnswer(option.id)}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {answer !== undefined && (
        <div className="ev-feedback">
          <p className={answer === question.correct ? "ev-verdict ok" : "ev-verdict fail"}>
            {answer === question.correct ? "Верно!" : "Неверно."}
          </p>
          <p>{question.explanation}</p>
          <button id="start-game" type="button" onClick={() => setIndex(index + 1)}>
            {index + 1 === questions.length ? "К итогам" : "Далее"}
          </button>
        </div>
      )}

      <Link to="/" className="test-link">На главную</Link>
    </>
  );
}
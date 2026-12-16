// Симулятор A/B-теста: сбор данных по дням, решения «внедрить» / «отказать» /
// «продолжить сбор». Логика — в классе ABTest (abTest.js); компонент показывает
// траекторию по дням и оценивает решение через ab.outcome.
// Решения заблокированы, пока данных мало (день < ab.minDecisionDay).

import { useState } from "react";

export default function ABTestSimulator({ ab, onResult, onNext }) {
  const [day, setDay] = useState(0);
  const [outcome, setOutcome] = useState(null);

  const canDecide = day >= ab.minDecisionDay;

  function decide(action) {
    const result = ab.outcome(action, day);
    setOutcome(result);
    onResult(result.passed);
  }

  function finish() {
    const result = ab.outcome("end", ab.maxDays);
    setOutcome(result);
    onResult(result.passed);
  }

  const shown = ab.days.slice(0, day);

  return (
    <>
      <p className="welcome-text">{ab.text}</p>

      {day > 0 && (
        <div className="ab-table-wrap">
          <table className="ab-table">
            <thead>
              <tr>
                <th>День</th>
                <th>N в группе</th>
                <th>Конверсия A</th>
                <th>Конверсия B</th>
                <th>Разница</th>
                <th>p-value</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.day} className={s.day === day ? "latest" : ""}>
                  <td>{s.day}</td>
                  <td>{s.n}</td>
                  <td>{(s.convA * 100).toFixed(1)}%</td>
                  <td>{(s.convB * 100).toFixed(1)}%</td>
                  <td>{(s.diff * 100 >= 0 ? "+" : "") + (s.diff * 100).toFixed(1)} п.п.</td>
                  <td className={s.pValue < 0.05 ? "ab-pvalue sig" : "ab-pvalue"}>{s.pValue.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!outcome && (
        <>
          <div className="ab-actions">
            {day === 0 && (
              <button type="button" className="ab-btn" onClick={() => setDay(1)}>Провести день теста</button>
            )}
            {day > 0 && (
              <button type="button" className="ab-btn stop" disabled={!canDecide} onClick={() => decide("stop")}>Остановить и внедрить</button>
            )}
            {day > 0 && (
              <button type="button" className="ab-btn reject" disabled={!canDecide} onClick={() => decide("reject")}>Отказать во внедрении</button>
            )}
            {day > 0 && day < ab.maxDays && (
              <button type="button" className="ab-btn" onClick={() => setDay(day + 1)}>Продолжить сбор</button>
            )}
            {day === ab.maxDays && (
              <button type="button" className="ab-btn" onClick={finish}>Завершить тест</button>
            )}
          </div>
          {day > 0 && !canDecide && (
            <p className="ab-hint">
              Мало данных: решения можно принимать с {ab.minDecisionDay}-го дня
              (не меньше {ab.minDecisionDay * ab.usersPerDay} пользователей в группе).
              На малой выборке p-value шумит — одного p &lt; 0.05 недостаточно.
            </p>
          )}
        </>
      )}

      {outcome && (
        <div className="ab-result">
          <p className={outcome.passed ? "ev-verdict ok" : "ev-verdict fail"}>
            {outcome.passed ? "Задание пройдено!" : "Задание не пройдено."}
          </p>
          <p>{outcome.message}</p>
          <button id="start-game" type="button" onClick={onNext}>К итогам</button>
        </div>
      )}
    </>
  );
}
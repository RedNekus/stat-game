// Страница игровых сессий (админ): список и детали по словам.

import { useEffect, useState } from "react";
import { API } from "../api.js";

function formatDate(value) {
  return value ? new Date(value).toLocaleString("ru-RU") : "—";
}

export default function GamesPage() {
  const [games, setGames] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    API.getGames()
      .then(setGames)
      .catch((err) => setError(err.message));
  }, []);

  async function showDetail(id) {
    setError("");
    if (detail?.id === id) {
      setDetail(null);
      return;
    }
    try {
      setDetail(await API.getGame(id));
    } catch (err) {
      setError(err.message);
    }
  }

  if (!games) {
    return <p>{error ? <span className="admin-error">{error}</span> : "Загрузка…"}</p>;
  }

  const wordsOf = (block) => detail.words.filter((w) => w.block === block);

  return (
    <>
      <h1>Игры</h1>
      {error && <p className="admin-error">{error}</p>}
      <p className="admin-note">Сессий: {games.length} (последние сверху)</p>
      <div className="table-scroll">
        <table className="terms-table">
          <thead>
            <tr>
              <th>Дата</th><th>IP</th><th>Пользователь</th>
              <th>Викторина</th><th>Кроссворд</th><th>Тест</th><th></th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => (
              <tr key={g.id}>
                <td className="term-word">{formatDate(g.created_at)}</td>
                <td>{g.ip || "—"}</td>
                <td>{g.username ?? "аноним"}</td>
                <td>{g.quiz_guessed} / {g.quiz_total}</td>
                <td>{g.crossword_total != null ? `${g.crossword_solved} / ${g.crossword_total}` : "—"}</td>
                <td>{g.test_total != null ? `${g.test_correct} / ${g.test_total}` : "—"}</td>
                <td>
                  <button type="button" className="term-delete" onClick={() => showDetail(g.id)}>
                    {detail?.id === g.id ? "Скрыть" : "Детали"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="game-detail">
          <h2>Сессия #{detail.id}</h2>
          <p className="admin-note">
            IP: {detail.ip || "—"} · User-Agent: {detail.user_agent || "—"} ·
            Викторина: {detail.quiz_seconds ?? "—"} с · Кроссворд: {detail.crossword_seconds ?? "—"} с ·
            Тест: {detail.test_seconds ?? "—"} с
          </p>
          <h3>Викторина</h3>
          <ul className="game-words">
            {wordsOf("quiz").map((w) => (
              <li key={w.id} className={w.correct ? "ok" : "fail"}>
                {w.correct ? "✓" : "✗"} {w.word}
                <span className="game-word-meta">
                  попыток: {w.attempts_used ?? "—"}, {w.seconds ?? "—"} с
                </span>
              </li>
            ))}
          </ul>
          {wordsOf("crossword").length > 0 && (
            <>
              <h3>Кроссворд</h3>
              <ul className="game-words">
                {wordsOf("crossword").map((w) => (
                  <li key={w.id} className={w.correct ? "ok" : "fail"}>
                    {w.correct ? "✓" : "✗"} {w.word}
                    <span className="game-word-meta">
                      {w.correct ? "разгадано" : "открыто ответом"}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {wordsOf("test").length > 0 && (
            <>
              <h3>Тест</h3>
              <ul className="game-words">
                {wordsOf("test").map((w) => (
                  <li key={w.id} className={w.correct ? "ok" : "fail"}>
                    {w.correct ? "✓" : "✗"} {w.word}
                    <span className="game-word-meta">{w.seconds ?? "—"} с</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </>
  );
}

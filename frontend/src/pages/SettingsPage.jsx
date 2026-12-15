// Страница настроек (админ): количество слов викторины и кроссворда.

import { useEffect, useState } from "react";
import { API } from "../api.js";

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState(null); // { text, kind }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    API.getSettings()
      .then(setSettings)
      .catch((err) => setMessage({ text: err.message, kind: "error" }));
  }, []);

  function handleChange(key, value) {
    setSettings((s) => ({ ...s, [key]: value }));
    setMessage(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const saved = await API.updateSettings({
        quiz_words: Number(settings.quiz_words),
        crossword_words: Number(settings.crossword_words),
      });
      setSettings(saved);
      setMessage({ text: "Настройки сохранены", kind: "success" });
    } catch (err) {
      setMessage({ text: err.message, kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (!settings) {
    return <p>{message ? <span className="admin-error">{message.text}</span> : "Загрузка…"}</p>;
  }

  return (
    <>
      <h1>Настройки</h1>
      <form className="admin-form" onSubmit={handleSubmit}>
        <label>
          Слов в викторине (2–20)
          <input
            type="number"
            min="2"
            max="20"
            value={settings.quiz_words}
            onChange={(e) => handleChange("quiz_words", e.target.value)}
            required
          />
        </label>
        <label>
          Слов в кроссворде (2–20)
          <input
            type="number"
            min="2"
            max="20"
            value={settings.crossword_words}
            onChange={(e) => handleChange("crossword_words", e.target.value)}
            required
          />
        </label>
        <button type="submit" disabled={busy}>{busy ? "Сохранение…" : "Сохранить"}</button>
        {message && <p className={message.kind === "success" ? "admin-success" : "admin-error"}>{message.text}</p>}
      </form>
      <p className="admin-note">
        Новые значения применяются при старте следующей сессии игры.
      </p>
    </>
  );
}

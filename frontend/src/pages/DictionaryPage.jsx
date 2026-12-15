// Страница словаря (админ): список терминов, добавление, редактирование, удаление.

import { useEffect, useState } from "react";
import { API } from "../api.js";

export default function DictionaryPage() {
  const [terms, setTerms] = useState(null);
  const [editing, setEditing] = useState(null); // id редактируемого термина
  const [word, setWord] = useState("");
  const [hint, setHint] = useState("");
  const [message, setMessage] = useState(null); // { text, kind }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    API.getTerms()
      .then(setTerms)
      .catch((err) => setMessage({ text: err.message, kind: "error" }));
  }, []);

  async function refresh() {
    setTerms(await API.getTerms());
  }

  function resetForm() {
    setEditing(null);
    setWord("");
    setHint("");
  }

  function startEdit(term) {
    setEditing(term.id);
    setWord(term.word);
    setHint(term.hint);
    setMessage(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (editing !== null) {
        await API.updateTerm(editing, word, hint);
        setMessage({ text: "Термин обновлён", kind: "success" });
      } else {
        await API.createTerm(word, hint);
        setMessage({ text: "Термин добавлен", kind: "success" });
      }
      resetForm();
      await refresh();
    } catch (err) {
      setMessage({ text: err.message, kind: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(term) {
    if (!window.confirm(`Удалить термин «${term.word}»?`)) return;
    setMessage(null);
    try {
      await API.deleteTerm(term.id);
      if (editing === term.id) resetForm();
      await refresh();
      setMessage({ text: `Термин «${term.word}» удалён`, kind: "success" });
    } catch (err) {
      setMessage({ text: err.message, kind: "error" });
    }
  }

  if (!terms) {
    return <p>{message ? <span className="admin-error">{message.text}</span> : "Загрузка…"}</p>;
  }

  return (
    <>
      <h1>Словарь</h1>
      <form className="admin-form" onSubmit={handleSubmit}>
        {editing !== null && <p className="admin-note">Редактирование термина</p>}
        <label>
          Термин (заглавные русские буквы, без пробелов)
          <input
            type="text"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            maxLength={64}
            required
          />
        </label>
        <label>
          Определение
          <input
            type="text"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            maxLength={500}
            required
          />
        </label>
        <div className="admin-form-actions">
          <button type="submit" disabled={busy}>
            {busy ? "Сохранение…" : editing !== null ? "Сохранить" : "Добавить"}
          </button>
          {editing !== null && (
            <button type="button" className="term-edit" onClick={resetForm}>Отмена</button>
          )}
        </div>
        {message && <p className={message.kind === "success" ? "admin-success" : "admin-error"}>{message.text}</p>}
      </form>

      <p className="admin-note">Терминов: {terms.length}</p>
      <div className="table-scroll">
        <table className="terms-table">
          <thead>
            <tr><th>Термин</th><th>Определение</th><th></th></tr>
          </thead>
          <tbody>
            {terms.map((term) => (
              <tr key={term.id}>
                <td className="term-word">{term.word}</td>
                <td>{term.hint}</td>
                <td className="term-actions">
                  <button type="button" className="term-edit" onClick={() => startEdit(term)}>
                    Изменить
                  </button>
                  <button type="button" className="term-delete" onClick={() => handleDelete(term)}>
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Страница входа: логин/пароль → JWT → админ в настройки, игрок в кабинет.

import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import PasswordInput from "../components/PasswordInput.jsx";

export default function LoginPage() {
  const { user, ready, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (ready && user) {
    return <Navigate to={user.role === "admin" ? "/admin/settings" : "/account"} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const logged = await login(username, password);
      navigate(logged.role === "admin" ? "/admin/settings" : "/account");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Вход</h1>
      <form className="admin-form" onSubmit={handleSubmit}>
        <label>
          Логин
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Пароль
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <button type="submit" disabled={busy}>{busy ? "Вход…" : "Войти"}</button>
        {error && <p className="admin-error">{error}</p>}
      </form>
    </>
  );
}

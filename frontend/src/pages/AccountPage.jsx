// Личный кабинет: вкладки «Смена логина» и «Смена пароля».
// Обе операции требуют текущий пароль; он вводится вручную (без автоподстановки).

import { useState } from "react";
import { API } from "../api.js";
import { useAuth } from "../auth.jsx";
import PasswordInput from "../components/PasswordInput.jsx";

export default function AccountPage() {
  const { user, setUser } = useAuth();
  const [tab, setTab] = useState("username"); // "username" | "password"

  const [newUsername, setNewUsername] = useState("");
  const [usernamePassword, setUsernamePassword] = useState("");
  const [usernameMessage, setUsernameMessage] = useState(null); // { text, kind }
  const [usernameBusy, setUsernameBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState(null); // { text, kind }
  const [passwordBusy, setPasswordBusy] = useState(false);

  async function handleUsernameSubmit(event) {
    event.preventDefault();
    setUsernameBusy(true);
    setUsernameMessage(null);
    try {
      const updated = await API.changeUsername(newUsername.trim(), usernamePassword);
      setUser(updated);
      setNewUsername("");
      setUsernamePassword("");
      setUsernameMessage({ text: "Логин изменён", kind: "success" });
    } catch (err) {
      setUsernameMessage({ text: err.message, kind: "error" });
    } finally {
      setUsernameBusy(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    if (newPassword !== repeatPassword) {
      setPasswordMessage({ text: "Новые пароли не совпадают", kind: "error" });
      return;
    }
    setPasswordBusy(true);
    setPasswordMessage(null);
    try {
      await API.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setRepeatPassword("");
      setPasswordMessage({ text: "Пароль изменён", kind: "success" });
    } catch (err) {
      setPasswordMessage({ text: err.message, kind: "error" });
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <>
      <h1>Личный кабинет</h1>
      <p className="admin-note">
        Вы вошли как <strong>{user.username}</strong> ({user.role === "admin" ? "администратор" : "игрок"}).
      </p>

      <div className="account-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "username"}
          className={tab === "username" ? "account-tab active" : "account-tab"}
          onClick={() => setTab("username")}
        >
          Смена логина
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "password"}
          className={tab === "password" ? "account-tab active" : "account-tab"}
          onClick={() => setTab("password")}
        >
          Смена пароля
        </button>
      </div>

      {tab === "username" && (
        <form className="admin-form" onSubmit={handleUsernameSubmit}>
          <label>
            Новый логин
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              maxLength={64}
              autoComplete="off"
              required
            />
          </label>
          <label>
            Текущий пароль
            {/* new-password, а не current-password: браузер не подставляет сохранённый пароль */}
            <PasswordInput
              value={usernamePassword}
              onChange={(e) => setUsernamePassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          <button type="submit" disabled={usernameBusy}>{usernameBusy ? "Сохранение…" : "Сменить логин"}</button>
          {usernameMessage && (
            <p className={usernameMessage.kind === "success" ? "admin-success" : "admin-error"}>{usernameMessage.text}</p>
          )}
        </form>
      )}

      {tab === "password" && (
        <form className="admin-form" onSubmit={handlePasswordSubmit}>
          <label>
            Текущий пароль
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            Новый пароль (минимум 8 символов)
            <PasswordInput
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            Повторите новый пароль
            <PasswordInput
              value={repeatPassword}
              onChange={(e) => setRepeatPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
            />
          </label>
          <button type="submit" disabled={passwordBusy}>{passwordBusy ? "Сохранение…" : "Сменить пароль"}</button>
          {passwordMessage && (
            <p className={passwordMessage.kind === "success" ? "admin-success" : "admin-error"}>{passwordMessage.text}</p>
          )}
        </form>
      )}
    </>
  );
}
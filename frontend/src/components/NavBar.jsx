// Навигация видна только админу: рядовой пользователь не должен знать
// адрес входа в админку (вход — по прямому адресу /login).

import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (user?.role !== "admin") return null;

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <nav className="nav-bar">
      <Link to="/">Игра</Link>
      <Link to="/admin/settings">Настройки</Link>
      <Link to="/admin/dictionary">Словарь</Link>
      <Link to="/admin/games">Игры</Link>
      <span className="nav-user">
        <Link to="/account" title="Личный кабинет">
          <svg className="nav-user-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4.42 0-8 1.79-8 4v2h16v-2c0-2.21-3.58-4-8-4Z" />
          </svg>
          {user.username}
        </Link>
        <button type="button" onClick={handleLogout}>Выйти</button>
      </span>
    </nav>
  );
}

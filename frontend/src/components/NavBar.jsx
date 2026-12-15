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
        {user.username}
        <button type="button" onClick={handleLogout}>Выйти</button>
      </span>
    </nav>
  );
}

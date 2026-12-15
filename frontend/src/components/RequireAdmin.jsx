// Защита админ-страниц: без входа — на /login, без роли admin — сообщение.

import { Navigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

export default function RequireAdmin({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p>Проверка доступа…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <p>Недостаточно прав: нужна роль администратора.</p>;
  return children;
}

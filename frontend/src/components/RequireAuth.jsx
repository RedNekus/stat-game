// Защита страниц личного кабинета: без входа — на /login (роль не важна).

import { Navigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

export default function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p>Проверка доступа…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
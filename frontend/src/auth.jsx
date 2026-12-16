// ===== СОСТОЯНИЕ АВТОРИЗАЦИИ =====
// AuthProvider хранит текущего пользователя (по JWT из localStorage),
// useAuth даёт доступ к нему из страниц и навбара.

import { createContext, useContext, useEffect, useState } from "react";
import { API, clearToken, getToken, setToken } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // При старте проверяем сохранённый токен через /api/auth/me.
  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    API.me()
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setReady(true));
  }, []);

  async function login(username, password) {
    const data = await API.login(username, password);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    clearToken();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, ready, login, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

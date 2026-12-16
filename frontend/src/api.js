// ===== ОБЁРТКА НАД FETCH для запросов к бэкенду =====
// Префикс /api проксируется nginx (prod) или Vite dev-сервером (dev).
// JWT хранится в localStorage и отправляется в заголовке Authorization.

const BASE_URL = "/api";
const TOKEN_KEY = "stat-game-token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// Запрос к API: бросает Error (со status) при не-2xx, иначе парсит JSON.
// auth: true — добавить заголовок Authorization с JWT.
async function request(path, { method = "GET", body, auth = false } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(BASE_URL + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let detail = `API error ${res.status}: ${path}`;
    try {
      const data = await res.json();
      if (typeof data.detail === "string") detail = data.detail;
      else if (Array.isArray(data.detail)) detail = data.detail.map((d) => d.msg).join("; ");
    } catch {
      // тело не JSON — оставляем общее сообщение
    }
    const error = new Error(detail);
    error.status = res.status;
    throw error;
  }
  if (res.status === 204) return null;
  return res.json();
}

export const API = {
  // Полный список терминов словаря: [{ id, word, hint }, ...].
  getTerms: () => request("/terms"),

  // Кроссворд из count терминов: { rows, cols, words }.
  // guessed/missed — id угаданных и проваленных слов викторины; сервер
  // сначала берёт не игравшие слова, затем слова с ошибками, затем угаданные.
  getCrossword: (count = 8, { guessed = [], missed = [] } = {}) => {
    const params = new URLSearchParams({ count });
    guessed.forEach((id) => params.append("guessed", id));
    missed.forEach((id) => params.append("missed", id));
    return request(`/crossword?${params}`);
  },

  // Настройки игры: { quiz_words, crossword_words }.
  getSettings: () => request("/settings"),
  updateSettings: (settings) => request("/settings", { method: "PUT", body: settings, auth: true }),

  // Авторизация: вход возвращает { access_token, user }, me — пользователя по JWT.
  login: (username, password) => request("/auth/login", { method: "POST", body: { username, password } }),
  me: () => request("/auth/me", { auth: true }),

  // Личный кабинет: смена логина и пароля (обе операции требуют текущий пароль).
  changeUsername: (username, currentPassword) =>
    request("/auth/me/username", { method: "PUT", body: { username, current_password: currentPassword }, auth: true }),
  changePassword: (currentPassword, newPassword) =>
    request("/auth/me/password", { method: "PUT", body: { current_password: currentPassword, new_password: newPassword }, auth: true }),

  // Словарь (админ): добавление, редактирование и удаление терминов.
  createTerm: (word, hint) => request("/terms", { method: "POST", body: { word, hint }, auth: true }),
  updateTerm: (id, word, hint) => request(`/terms/${id}`, { method: "PUT", body: { word, hint }, auth: true }),
  deleteTerm: (id) => request(`/terms/${id}`, { method: "DELETE", auth: true }),

  // Отчёты об играх (публичные): викторина создаёт сессию, кроссворд дозаписывает.
  // auth: true — если пользователь вошёл, сервер привяжет сессию к нему.
  saveGame: (report) => request("/games", { method: "POST", body: report, auth: true }),
  saveCrossword: (sessionId, report) =>
    request(`/games/${sessionId}/crossword`, { method: "POST", body: report }),
  // Тест по статистике — отдельная сессия, отчёт шлётся по завершении теста.
  saveTest: (report) => request("/games/test", { method: "POST", body: report, auth: true }),

  // Игровые сессии (админ): список и детали по словам.
  getGames: (limit = 50) => request(`/games?limit=${limit}`, { auth: true }),
  getGame: (id) => request(`/games/${id}`, { auth: true }),
};

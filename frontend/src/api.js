// ===== ОБЁРТКА НАД FETCH для запросов к бэкенду =====
// Префикс /api проксируется nginx (prod) или Vite dev-сервером (dev).

const BASE_URL = "/api";

// GET-запрос: бросает Error при не-2xx ответе, иначе возвращает распарсенный JSON.
async function request(path) {
  const res = await fetch(BASE_URL + path);
  if (!res.ok) {
    throw new Error(`API error ${res.status}: ${path}`);
  }
  return res.json();
}

export const API = {
  // Полный список терминов словаря: [{ id, word, hint }, ...].
  getTerms: () => request("/terms"),

  // Кроссворд из count случайных терминов: { rows, cols, words }.
  getCrossword: (count = 8) => request(`/crossword?count=${count}`),
};

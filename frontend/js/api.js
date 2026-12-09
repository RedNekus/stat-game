// ===== ОБЁРТКА НАД FETCH для запросов к бэкенду =====
// Все обращения к API идут через этот модуль.
// Префикс /api проксируется nginx на backend (см. nginx.conf).

window.API = (() => {
  const BASE_URL = "/api";

  // GET-запрос: бросает Error при не-2xx ответе, иначе возвращает распарсенный JSON.
  async function request(path) {
    const res = await fetch(BASE_URL + path);
    if (!res.ok) {
      throw new Error(`API error ${res.status}: ${path}`);
    }
    return res.json();
  }

  // Случайный термин для генерации раунда: { id, word, hint }.
  function getRandomTerm() {
    return request("/terms/random");
  }

  // Полный список терминов словаря: [{ id, word, hint }, ...].
  function getTerms() {
    return request("/terms");
  }

  return { getRandomTerm, getTerms };
})();

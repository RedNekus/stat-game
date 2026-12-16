// ===== ЧИСТАЯ ЛОГИКА «ТЕСТА ПО СТАТИСТИКЕ» =====
// Типы вопросов (для каждого своя функция-генератор, реестр QUESTION_TYPES):
// - «Оцени математическое ожидание» — симулятор ставок, ответ по знаку EV;
// - «Динамический Байес» — медицинский или спам-тест, ответ по формуле Байеса;
// - «Ловушка базовой ставки» — качественный вопрос «что вероятнее»;
// - «Угадай параметр» — выборка из N(μ, σ), оценка μ и σ по 4 парам.
// Финальное задание — симулятор A/B-теста: логика в классе ABTest (abTest.js).
// Сценарии генерируются на клиенте; правильный ответ считается при генерации.

import { shuffle } from "./game.js";
import { ABTest } from "./abTest.js";

export const EV_TEST_QUESTIONS = 5;

const COSTS = [50, 100, 150, 200, 250, 300];
const PROBS = [5, 10, 15, 20, 25, 30, 40, 50];

export const EV_OPTIONS = [
  { id: "play", label: "Играть, EV положительно (+)" },
  { id: "skip", label: "Не играть, EV отрицательно (-)" },
  { id: "more", label: "Нужны дополнительные данные" },
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Число монет для вывода: целое или с одним знаком после запятой.
export function formatCoins(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

// ===== Тип 1: «Оцени математическое ожидание» =====

// Один случайный сценарий ставок. wantedSign (+1/-1) задаёт знак EV; без него — случайный.
// Выплата подбирается так, чтобы |EV| был заметным (20–80% стоимости),
// округление до 10 монет не меняет знак.
export function generateScenario(wantedSign) {
  const cost = pick(COSTS);
  const probability = pick(PROBS);
  const sign = wantedSign ?? (Math.random() < 0.5 ? 1 : -1);
  const margin = cost * (0.2 + Math.random() * 0.6);
  const payout = Math.max(10, Math.round((cost + sign * margin) / (probability / 100) / 10) * 10);
  const ev = (payout * probability) / 100 - cost;
  return { cost, probability, payout, ev, correct: ev > 0 ? "play" : "skip" };
}

// Текст вопроса — формат из задания пользователя.
export function buildScenarioText(s) {
  return `Стоимость участия: ${s.cost} монет. Выигрыш: ${s.payout} монет с вероятностью ${s.probability}%, иначе 0. Ваши действия?`;
}

// Разбор после ответа: расчёт EV и вывод.
export function explainScenario(s) {
  const verdict = s.ev > 0
    ? "Математическое ожидание положительное — играть выгодно."
    : "Математическое ожидание отрицательное — играть невыгодно.";
  return `EV = ${s.payout} × ${s.probability}% − ${s.cost} = ${formatCoins(s.ev)} монет. ${verdict} Данных достаточно: известны стоимость, выплата и вероятность.`;
}

export function generateEvQuestion(wantedSign) {
  const s = generateScenario(wantedSign);
  return {
    type: "ev",
    title: "Оцени математическое ожидание",
    text: buildScenarioText(s),
    options: EV_OPTIONS,
    correct: s.correct,
    explanation: explainScenario(s),
    ev: s.ev,
  };
}

// ===== Тип 2: «Динамический Байес» (медицинский или спам-тест) =====

// Реалистичные диапазоны: распространенность болезни мала, доля спама велика;
// чувствительность высокая, специфичность заметно ниже 100%.
const MEDICAL_PREVALENCE = [0.5, 1, 2, 5];
const MEDICAL_SENSITIVITY = [90, 92, 95, 97, 99];
const MEDICAL_SPECIFICITY = [85, 90, 92, 95, 97, 99];
const SPAM_SHARE = [10, 20, 30, 40, 50, 60];
const SPAM_SENSITIVITY = [90, 95, 97, 99];
const SPAM_FALSE_POSITIVE = [1, 2, 5, 10];

// Вопрос на теорему Байеса: P(цель | положительный тест).
// Правильный диапазон — округлённый апостериор; дистракторы — базовая ставка,
// чувствительность, 50% и доля ложных срабатываний (плюс запасные значения).
export function generateBayesQuestion() {
  const medical = Math.random() < 0.5;
  const p = medical ? pick(MEDICAL_PREVALENCE) : pick(SPAM_SHARE);
  const se = medical ? pick(MEDICAL_SENSITIVITY) : pick(SPAM_SENSITIVITY);
  const sp = medical ? pick(MEDICAL_SPECIFICITY) : 100 - pick(SPAM_FALSE_POSITIVE);
  const fp = 100 - sp;
  const posterior = ((se * p) / (se * p + fp * (100 - p))) * 100;
  const correct = Math.round(posterior);

  const values = [correct];
  for (const v of [Math.round(p), se, 50, fp, 25, 75, 10, 90, 5, 99, 40, 60]) {
    if (values.length >= 4) break;
    if (!values.includes(v)) values.push(v);
  }
  const options = shuffle(values).map((v, i) => ({ id: String(v), label: `${"АБВГ"[i]}) ~${v}%` }));

  const text = medical
    ? `Распространенность болезни: ${p}%. Чувствительность теста: ${se}%. Специфичность: ${sp}%. Тест пациента дал положительный результат. Какова примерная вероятность, что он действительно болен?`
    : `Доля спама во входящих: ${p}%. Фильтр верно помечает спам в ${se}% случаев. Обычные письма ошибочно помечаются как спам в ${fp}% случаев. Письмо помечено как спам. Какова примерная вероятность, что это действительно спам?`;
  const target = medical ? "болен" : "спам";
  const explanation = `По формуле Байеса: P(${target} | +) = (${se}% × ${p}%) / (${se}% × ${p}% + ${fp}% × ${100 - p}%) ≈ ${posterior.toFixed(1)}%, то есть примерно ${correct}%.`;

  return {
    type: "bayes",
    title: "Динамический Байес",
    text,
    options,
    correct: String(correct),
    explanation,
  };
}

// ===== Тип 3: «Ловушка базовой ставки» =====

// Качественный вопрос: редкая болезнь + неидеальный тест, случайный человек
// без симптомов получил положительный результат. Диапазоны подобраны так,
// что апостериорная вероятность болезни всегда < 50% — верна «ложная тревога».
const BR_PREVALENCE = [500, 1000, 2000, 5000]; // 1 человек из N
const BR_SENSITIVITY = [95, 99];
const BR_FALSE_POSITIVE = [2, 5, 10];

export function generateBaseRateQuestion() {
  const n = pick(BR_PREVALENCE);
  const se = pick(BR_SENSITIVITY);
  const fp = pick(BR_FALSE_POSITIVE);
  // Натуральные частоты на 10000 человек — для разбора.
  const sick = 10000 / n;
  const detected = Math.round((sick * se) / 100);
  const healthy = 10000 - sick;
  const falseAlarms = Math.round((healthy * fp) / 100);
  const positives = detected + falseAlarms;
  const pct = Math.round((detected / positives) * 100);

  const options = shuffle([
    { id: "sick", label: "Человек действительно болен" },
    { id: "false", label: "Это ложная тревога" },
    { id: "equal", label: "Шансы 50 на 50" },
  ]);
  return {
    type: "baserate",
    title: "Ловушка базовой ставки",
    text: `Болезнь встречается у 1 человека из ${n}. Тест распознаёт больных в ${se}% случаев, а у здоровых даёт ложный положительный результат в ${fp}% случаев. Случайно выбранный человек без симптомов получил положительный тест. Что вероятнее?`,
    options,
    correct: "false",
    explanation: `На 10000 человек: больных ${sick}, тест поймает ${detected}; здоровых ${healthy}, ложных тревог ${falseAlarms}. Среди положительных тестов больных лишь ${detected} из ${positives} (~${pct}%). Базовая ставка делает ложную тревогу намного вероятнее.`,
  };
}

// ===== Тип 4: «Угадай параметр» (нормальное распределение) =====

const PARAM_MU = [30, 40, 50, 60, 80, 100];
const PARAM_SIGMA = [3, 5, 8, 10, 12, 15];

// Стандартный нормальный случай (Бокс–Мюллер).
function gaussian() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function mean(values) {
  return values.reduce((sum, x) => sum + x, 0) / values.length;
}

// Выборочное стандартное отклонение (n − 1).
function stdev(values) {
  const m = mean(values);
  const variance = values.reduce((sum, x) => sum + (x - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

// Расстояние пары (μ, σ) до выборочных статистик в единицах истинной σ.
function pairDistance(mu, sigma, m, s, sigmaTrue) {
  return ((m - mu) / sigmaTrue) ** 2 + ((s - sigma) / sigmaTrue) ** 2;
}

// Выборка 15–20 целых чисел из N(μ, σ); верная пара — истинные параметры.
// Дистракторы сдвинуты по μ на ≥ 2σ и/или по σ в 1.6–2.2 / 0.45–0.65 раза.
// Перегенерация, пока верная пара не окажется ближайшей к выборочным
// статистикам — чтобы оценка по выборке всегда указывала на верный ответ.
export function generateParamsQuestion() {
  const mu = pick(PARAM_MU);
  const sigma = pick(PARAM_SIGMA);
  const n = 15 + Math.floor(Math.random() * 6);

  const shift = () => sigma * (2 + Math.random() * 1.5);
  const bigFactor = 1.6 + Math.random() * 0.6;
  const smallFactor = 0.45 + Math.random() * 0.2;
  const sign = Math.random() < 0.5 ? 1 : -1;
  const candidates = [
    [mu, sigma],
    [Math.round(mu + sign * shift()), sigma],
    [mu, Math.max(1, Math.round(sigma * bigFactor))],
    [Math.round(mu - sign * shift()), Math.max(1, Math.round(sigma * smallFactor))],
  ];

  let values;
  let m;
  let s;
  for (let attempt = 0; attempt < 50; attempt++) {
    values = Array.from({ length: n }, () => Math.round(mu + sigma * gaussian()));
    m = mean(values);
    s = stdev(values);
    const distances = candidates.map(([a, b]) => pairDistance(a, b, m, s, sigma));
    if (distances[0] === Math.min(...distances)) break;
  }

  const options = shuffle(candidates).map(([a, b], i) => ({
    id: `${a}:${b}`,
    label: `${"АБВГ"[i]}) μ ≈ ${a}, σ ≈ ${b}`,
  }));
  return {
    type: "params",
    title: "Угадай параметр",
    text: `Вот выборка из ${n} значений: [${values.join(", ")}]. Известно, что данные взяты из нормального распределения. Оцените математическое ожидание (μ) и стандартное отклонение (σ).`,
    options,
    correct: `${mu}:${sigma}`,
    explanation: `Истинные параметры: μ = ${mu}, σ = ${sigma}. Выборочное среднее ≈ ${m.toFixed(1)}, выборочное стандартное отклонение ≈ ${s.toFixed(1)} — они ближе всего к верной паре.`,
  };
}

// ===== Сборка теста =====

// Реестр типов: новый тип добавляется сюда своей функцией-генератором.
const QUESTION_TYPES = [
  { type: "ev", generate: generateEvQuestion },
  { type: "bayes", generate: generateBayesQuestion },
  { type: "baserate", generate: generateBaseRateQuestion },
  { type: "params", generate: generateParamsQuestion },
];

// Тест из count вопросов: гарантированно по одному вопросу каждого типа,
// остальные — случайного типа; среди EV-вопросов (если их ≥ 2) — оба знака EV.
export function generateTest(count = EV_TEST_QUESTIONS) {
  const questions = shuffle(QUESTION_TYPES).slice(0, count).map((t) => t.generate());
  while (questions.length < count) questions.push(pick(QUESTION_TYPES).generate());
  const result = shuffle(questions);
  const evs = result.filter((q) => q.type === "ev");
  if (evs.length >= 2) {
    const sign = Math.sign(evs[0].ev);
    if (evs.every((q) => Math.sign(q.ev) === sign)) {
      const idx = result.lastIndexOf(evs[evs.length - 1]);
      result[idx] = generateEvQuestion(-sign);
    }
  }
  return result;
}

// Полный тест: count случайных вопросов (по одному каждого типа + добор)
// и финальное интерактивное задание — симулятор A/B-теста (класс ABTest).
// count и параметры A/B приходят из настроек игры (админка).
export function generateStatTest(count = EV_TEST_QUESTIONS, abOptions = {}) {
  const ab = new ABTest(abOptions);
  return [...generateTest(count), { type: "abtest", title: ab.title, text: ab.text, correct: "pass", ab }];
}
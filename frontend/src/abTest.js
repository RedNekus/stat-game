// ===== Симулятор A/B-теста: логика в отдельном классе =====
// Сценарии: «плюс» (конверсия выше), «минус» (ниже), «нет эффекта».
// Текущая конверсия и гипотеза случайные; траектория p-value считается
// при генерации. Решения — не раньше minDecisionDay: на малой
// выборке p-value шумит, одного p < 0.05 недостаточно.
// Параметры (usersPerDay, maxDays, minDecisionDay) приходят из настроек
// игры (админка); дефолты ниже используются без настроек.

const DEFAULT_USERS_PER_DAY = 200; // пользователей в каждую группу за день
const DEFAULT_MAX_DAYS = 14;
const DEFAULT_MIN_DECISION_DAY = 3; // минимум данных: 600 пользователей в группе
const STABILIZE_DAY = 8; // с этого дня отказ обоснован (сценарий «нет эффекта»)
const BASES = [5, 8, 10, 12, 15]; // % текущей конверсии
const DELTAS = [3, 4]; // сдвиг гипотезы, п.п.

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function binomial(n, p) {
  let count = 0;
  for (let i = 0; i < n; i++) if (Math.random() < p) count++;
  return count;
}

// Стандартная нормальная CDF (аппроксимация Абрамовица–Стигана, ошибка < 1.5e-7).
function normalCdf(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
  const tail = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

// Двусторонний p-value двухпропорционного z-теста (pooled).
function twoPropPValue(xA, nA, xB, nB) {
  const pooled = (xA + xB) / (nA + nB);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / nA + 1 / nB));
  const z = Math.abs(xB / nB - xA / nA) / se;
  return 2 * (1 - normalCdf(z));
}

export class ABTest {
  constructor(options = {}) {
    this.title = "Симулятор A/B-теста";
    this.scenario = pick(["positive", "none", "negative"]);
    this.base = pick(BASES) / 100;
    const delta = pick(DELTAS) / 100;
    this.hypothesis = this.base + delta;
    this.trueB = this.scenario === "positive" ? this.hypothesis
      : this.scenario === "negative" ? this.base - delta : this.base;
    this.usersPerDay = options.usersPerDay ?? DEFAULT_USERS_PER_DAY;
    this.maxDays = options.maxDays ?? DEFAULT_MAX_DAYS;
    this.minDecisionDay = options.minDecisionDay ?? DEFAULT_MIN_DECISION_DAY;
    this.momentDay = null;
    this.days = [];
    this.generate();
  }

  get text() {
    const pct = (x) => `${Math.round(x * 100)}%`;
    return `Мы тестируем новую кнопку. Текущая конверсия ${pct(this.base)}. Предполагаем, что новая даст ${pct(this.hypothesis)}. Каждый день теста добавляет ${this.usersPerDay} пользователей в каждую группу. Решения можно принимать с ${this.minDecisionDay}-го дня (не меньше ${this.minDecisionDay * this.usersPerDay} пользователей в группе). Следите за p-value и решите: внедрить, отказать во внедрении или продолжить сбор.`;
  }

  // Траектория перегенерируется, пока не выполнены условия сценария:
  // - плюс/минус: момент = первый день стабильной значимости нужного знака,
  //   но не раньше minDecisionDay (если значимость пришла раньше, момент —
  //   день минимума данных, когда кнопки разблокируются); значимость от
  //   момента до maxDays не пропадает и знак держится;
  // - нет эффекта: ловушка p < 0.05 в первые три дня окна решений
  //   и стабилизация ≥ 0.10 к 10-му дню (с 8-го дня отказ обоснован);
  //   дальние дни могут снова колебаться.
  generate() {
    for (let attempt = 0; attempt < 1000; attempt++) {
      this.days = [];
      let xA = 0;
      let xB = 0;
      for (let d = 1; d <= this.maxDays; d++) {
        xA += binomial(this.usersPerDay, this.base);
        xB += binomial(this.usersPerDay, this.trueB);
        const n = this.usersPerDay * d;
        this.days.push({
          day: d,
          n,
          convA: xA / n,
          convB: xB / n,
          diff: xB / n - xA / n,
          pValue: twoPropPValue(xA, n, xB, n),
        });
      }
      if (this.scenario === "none") {
        const dip = this.days.some((s) => s.day >= this.minDecisionDay && s.day <= this.minDecisionDay + 2 && s.pValue < 0.05);
        const stableUntil = Math.min(this.maxDays, STABILIZE_DAY + 2);
        const stable = this.days.filter((s) => s.day >= STABILIZE_DAY && s.day <= stableUntil).every((s) => s.pValue >= 0.10);
        if (dip && stable) {
          this.momentDay = null;
          return;
        }
      } else {
        const wantSign = this.scenario === "positive" ? 1 : -1;
        const first = this.days.find((s) => s.pValue < 0.05 && Math.sign(s.diff) === wantSign);
        if (first) {
          const start = Math.max(first.day, this.minDecisionDay);
          const stable = this.days.filter((s) => s.day >= start)
            .every((s) => s.pValue < 0.05 && Math.sign(s.diff) === wantSign);
          if (stable) {
            this.momentDay = start;
            return;
          }
        }
      }
    }
  }

  // Итог решения: action "stop" (внедрить), "reject" (отказать) или
  // "end" (досбор до лимита). Момент — первый день стабильной значимости;
  // лишний день после момента = проигрыш (выбор пользователя).
  // Без эффекта отказ верен с 8-го дня, ранний отказ = проигрыш «мало данных».
  outcome(action, day) {
    const pct = (x) => `${(x * 100).toFixed(1)}%`;
    const stats = this.days[day - 1];
    const p = stats.pValue.toFixed(3);
    if (this.scenario === "positive") {
      if (action === "reject") {
        return { passed: false, message: `Зря отказались! Эффект был реален: истинная конверсия новой кнопки ${pct(this.trueB)} против ${pct(this.base)}. Стабильная значимость наступила на день ${this.momentDay} — вариант стоило внедрить.` };
      }
      if (action === "end") {
        return { passed: false, message: `Слишком осторожно! Эффект был реален (${pct(this.base)} → ${pct(this.trueB)}), стабильная значимость — с день ${this.momentDay}. Вы собирали данные до конца и упустили внедрение.` };
      }
      if (day === this.momentDay) {
        return { passed: true, message: `Верно! Эффект реален: истинная конверсия ${pct(this.trueB)} против ${pct(this.base)}. На день ${day} p-value = ${p} < 0.05 и дальше не пропадает — момент внедрения.` };
      }
      if (day < this.momentDay) {
        return { passed: false, message: `Рано! На день ${day} стабильных свидетельств ещё нет (p-value = ${p}). Момент внедрения наступил бы на день ${this.momentDay}.` };
      }
      return { passed: false, message: `Поздно! Момент был на день ${this.momentDay}, когда p-value стал стабильно < 0.05. Вы внедрили на день ${day} — лишний день сбора.` };
    }
    if (this.scenario === "negative") {
      if (action === "stop") {
        return { passed: false, message: `Худшее решение! Истинная конверсия новой кнопки ${pct(this.trueB)} ниже текущей ${pct(this.base)} — вы внедрили убыточный вариант.` };
      }
      if (action === "end") {
        return { passed: false, message: `Вы проворонили момент: истинная конверсия была ниже (${pct(this.base)} → ${pct(this.trueB)}), значимый минус виден с день ${this.momentDay}, но вы собирали данные до конца.` };
      }
      if (day === this.momentDay) {
        return { passed: true, message: `Верно! Истинная конверсия новой кнопки ${pct(this.trueB)} ниже ${pct(this.base)}. На день ${day} p-value = ${p} < 0.05 при отрицательной разнице — вы вовремя отказались от внедрения.` };
      }
      if (day < this.momentDay) {
        return { passed: false, message: `Рано! На день ${day} стабильных доказательств ещё нет (p-value = ${p}). Значимый минус наступил бы на день ${this.momentDay}.` };
      }
      return { passed: false, message: `Поздно! Значимый минус был виден с день ${this.momentDay}, а вы отказались только на день ${day} — лишний день сбора.` };
    }
    const dip = this.days.find((s) => s.day >= this.minDecisionDay && s.day <= this.minDecisionDay + 2 && s.pValue < 0.05);
    const day10 = this.days[9];
    const trap = dip
      ? `p-value = ${dip.pValue.toFixed(3)} на день ${dip.day} был ложной тревогой малой выборки, к день 10 он стабилизировался на ${day10.pValue.toFixed(2)}.`
      : "Значимых свидетельств так и не появилось.";
    if (action === "stop") {
      return { passed: false, message: `Ловушка! Истинные конверсии были равны (${pct(this.base)}). ${trap} Внедрять нечего — вы остановились на шуме.` };
    }
    if (action === "reject") {
      if (day >= STABILIZE_DAY) {
        return { passed: true, message: `Верно! Истинные конверсии были равны (${pct(this.base)}). ${trap} К день ${day} данных достаточно — вы обоснованно отказались от внедрения.` };
      }
      return { passed: false, message: `Рано! На день ${day} данных мало, p-value ещё скачет. ${trap} Отказ без достаточных данных — тоже поспешное решение.` };
    }
    return { passed: true, message: `Верно! Истинные конверсии были равны (${pct(this.base)}). ${trap} Вы не поддались соблазну ранней остановки и досбирали до конца.` };
  }
}
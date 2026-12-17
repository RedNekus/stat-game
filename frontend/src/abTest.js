const DEFAULT_USERS_PER_DAY = 200;
const DEFAULT_MAX_DAYS = 14;
const DEFAULT_ALPHA = 0.05;
const DEFAULT_POWER = 0.80;
const BASES = [5, 8, 10, 12, 15];
const DELTAS = [3, 4];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function binomial(n, p) {
  let c = 0;
  for (let i = 0; i < n; i++) if (Math.random() < p) c++;
  return c;
}

function normalCdf(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
  const tail = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

// z для двустороннего alpha: 2*(1-Φ(z))=alpha (бисекция по готовой normalCdf)
function zTwoSided(alpha) {
  let lo = 0, hi = 10;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (2 * (1 - normalCdf(m)) > alpha) ? lo = m : hi = m; }
  return (lo + hi) / 2;
}
// z для мощности: Φ(z)=power
function zPower(power) {
  let lo = 0, hi = 10;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (normalCdf(m) < power) ? lo = m : hi = m; }
  return (lo + hi) / 2;
}

function twoPropPValue(xA, nA, xB, nB) {
  const pooled = (xA + xB) / (nA + nB);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / nA + 1 / nB));
  if (!(se > 0)) return 1; // защита от нулевых конверсий / se=0 -> NaN
  const z = Math.abs(xB / nB - xA / nA) / se;
  return 2 * (1 - normalCdf(z));
}

export class ABTest {
  constructor(options = {}) {
    this.title = "Симулятор A/B-теста!!!";
    this.usersPerDay = Math.max(1, Math.round(options.usersPerDay ?? DEFAULT_USERS_PER_DAY));
    this.maxDays = Math.max(1, Math.round(options.maxDays ?? DEFAULT_MAX_DAYS));
    this.alpha = options.alpha ?? DEFAULT_ALPHA;
    this.power = options.power ?? DEFAULT_POWER;
    if (!(this.alpha > 0 && this.alpha < 1) || !(this.power > 0 && this.power < 1))
      throw new RangeError("alpha и power должны быть в (0,1)");

    this.scenario = pick(["positive", "none", "negative"]);
    this.base = pick(BASES) / 100;
    let delta = pick(DELTAS) / 100;
    delta = Math.min(delta, this.base - 0.01, 0.95 - this.base); // чтобы minus не ушёл в <=0
    this.mde = delta;
    this.hypothesis = this.base + delta;
    this.trueB = this.scenario === "positive" ? this.hypothesis
      : this.scenario === "negative" ? this.base - delta : this.base;

    // ГОРИЗОНТ: сколько данных нужно для MDE, считаем ДО теста
    const za = zTwoSided(this.alpha), zb = zPower(this.power);
    const pbar = this.base + this.mde / 2;
    this.nPlan = Math.ceil(2 * (za + zb) ** 2 * pbar * (1 - pbar) / (this.mde ** 2));
    this.horizon = Math.min(this.maxDays, Math.max(1, Math.ceil(this.nPlan / this.usersPerDay)));
    this.underpowered = this.nPlan > this.maxDays * this.usersPerDay;

    this.days = [];
    this.generate();
  }

  get text() {
    const pct = (x) => `${Math.round(x * 100)}%`;
    return `Тестируем новую кнопку! Текущая конверсия ${pct(this.base)}, гипотеза ${pct(this.hypothesis)} (MDE ${Math.round(this.mde * 100)} п.п.). ` +
      `По ${this.usersPerDay} пользователей в группу в день. Плановый горизонт — день ${this.horizon} (n≈${this.nPlan}/группу). ` +
      `До горизонта только «продолжить»: ранняя остановка на номинальном p — ошибка процесса. ` +
      `На горизонте реши один раз по финальному тесту: значимо и плюс → внедрить; значимо и минус → отказать; не значимо → не внедрять.` +
      (this.underpowered ? ` Внимание: maxDays мал, тест недомощен — вывод «эффекта нет» будет слабым.` : "");
  }

  // ЧЕСТНАЯ симуляция, без отбора по будущему
  generate() {
    let xA = 0, xB = 0;
    const za = zTwoSided(this.alpha);
    for (let d = 1; d <= this.maxDays; d++) {
      xA += binomial(this.usersPerDay, this.base);
      xB += binomial(this.usersPerDay, this.trueB);
      const n = this.usersPerDay * d;
      const convA = xA / n, convB = xB / n;
      const seCi = Math.sqrt(convA * (1 - convA) / n + convB * (1 - convB) / n);
      this.days.push({
        day: d, n, convA, convB, diff: convB - convA,
        pValue: twoPropPValue(xA, n, xB, n),
        ciHalf: za * seCi,
      });
    }
  }

  // Наблюдаемая рекомендация на конкретный день (то, что игрок может проверить сам)
  recommendation(day) {
    const s = this.days[day - 1];
    if (s.pValue < this.alpha && s.diff > 0) return "stop";
    if (s.pValue < this.alpha && s.diff < 0) return "reject";
    return "reject"; // не значимо -> не внедрять
  }

  outcome(action, day) {
    if (!["stop", "reject", "end"].includes(action)) throw new RangeError("action: stop|reject|end");
    if (!Number.isInteger(day) || day < 1 || day > this.maxDays) throw new RangeError("day вне диапазона");
    const s = this.days[day - 1];
    const pct = (x) => `${(x * 100).toFixed(1)}%`;

    // Ранняя остановка = ошибка процесса ВСЕГДА, независимо от истины
    if (action !== "end" && day < this.horizon) {
      return {
        passed: false, truthMatched: false, horizon: this.horizon,
        message: `Рано. Горизонт — день ${this.horizon} (n≈${this.nPlan}/группу для MDE ${Math.round(this.mde * 100)} п.п.), на день ${day} n=${s.n} недостаточно. ` +
          `Остановка на номинальном p=${s.pValue.toFixed(3)} — peeking: при ежедневных просмотрах это ~22% ложных тревог вместо 5%. Оцениваем правило, а не исход.`,
      };
    }

    const effDay = action === "end" ? this.maxDays : day;
    const rec = this.recommendation(effDay);
    const effAction = action === "end" ? rec : action; // досбор до конца = применить правило в конце
    const passed = effAction === rec;                 // соблюдено ли правило
    const truthAction = this.scenario === "positive" ? "stop" : "reject";
    const truthMatched = effAction === truthAction;    // совпало ли с истиной (отдельно!)
    const es = this.days[effDay - 1];

    let err = "";
    if (!truthMatched) {
      err = effAction === "stop"
        ? ` Это ошибка I рода (~${Math.round(this.alpha * 100)}%): истинно эффекта нет/минус, а тест ложно значим.`
        : ` Это ошибка II рода (~${Math.round((1 - this.power) * 100)}%): эффект реален, но тест его не поймал.`;
    }
    return {
      passed, truthMatched, horizon: this.horizon, recommendation: rec,
      message: `День ${effDay}: p=${es.pValue.toFixed(3)}, разница ${(es.diff * 100).toFixed(1)} п.п. → по правилу «${rec === "stop" ? "внедрить" : "не внедрять"}». ` +
        `Истина: B=${pct(this.trueB)} против A=${pct(this.base)} (${this.scenario}). ` +
        (passed ? `Правило соблюдено.` : `Правило нарушено: на горизонте тест говорил «${rec}», а ты выбрал «${effAction}».`) + err,
    };
  }
}
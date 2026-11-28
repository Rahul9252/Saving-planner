// All money maths for RetireReady. Pure functions — no React, easy to test.
// Rates are entered as percentages (e.g. 12 = 12% per year).

export const BUCKETS = [
  { key: 'pf', label: 'PF / EPF', defaultRate: 8.25 },
  { key: 'nps', label: 'NPS', defaultRate: 10 },
  { key: 'mf', label: 'Mutual Funds', defaultRate: null }, // null = use expected return
  { key: 'fd', label: 'Fixed Deposit', defaultRate: 7 },
];

const pct = (x) => (Number(x) || 0) / 100;

/** Parse "DD-MM-YYYY" / "DD/MM/YYYY" (any date, past or future) into a local Date, or null. */
export function parseDate(str) {
  const m = String(str || '').trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (d.getDate() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1) return null;
  return d;
}

/** Parse "DD-MM-YYYY" or "DD/MM/YYYY" into a Date (local), or null. */
export function parseDob(str) {
  const m = String(str || '').trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (d.getDate() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1) return null;
  if (d > new Date()) return null;
  return d;
}

/** Age in fractional years. */
export function ageFromDob(dob, now = new Date()) {
  return (now - dob) / (365.2425 * 24 * 3600 * 1000);
}

/** Monthly rate equivalent to an annual rate (compounded). */
export function monthlyRate(annual) {
  return Math.pow(1 + annual, 1 / 12) - 1;
}

/**
 * Corpus needed at retirement so withdrawals (start of each year) cover an expense
 * that keeps growing with inflation, until `years` run out.
 * annualExpense = first-year expense at retirement.
 */
export function corpusNeeded(annualExpense, years, postReturn, inflation) {
  if (years <= 0) return 0;
  const r = postReturn;
  const i = inflation;
  if (Math.abs(r - i) < 1e-9) return annualExpense * years;
  const g = (1 + i) / (1 + r);
  return annualExpense * ((1 - Math.pow(g, years)) / (r - i)) * (1 + r);
}

function bucketRate(profile, key) {
  const v = profile.rates?.[key];
  if (v !== undefined && v !== null && v !== '') return pct(v);
  const b = BUCKETS.find((x) => x.key === key);
  return b.defaultRate === null ? pct(profile.expectedReturn) : pct(b.defaultRate);
}

/** Future value of all current balances after `years`. */
export function futureValueOfBalances(profile, balances, years) {
  return BUCKETS.reduce((sum, b) => {
    const bal = Number(balances?.[b.key]) || 0;
    return sum + bal * Math.pow(1 + bucketRate(profile, b.key), years);
  }, 0);
}

export function totalBalance(balances) {
  return BUCKETS.reduce((s, b) => s + (Number(balances?.[b.key]) || 0), 0);
}

// ─── Recurring (auto) investments ─────────────────────────────────────────────
// A recurring item: { id, bucket, amount, day, endType: 'retirement'|'age'|'date',
//   endAge, endDate ('DD-MM-YYYY'), stepUp (% per year), paused, startDate ('YYYY-MM-DD'),
//   processed: ['YYYY-MM-DD', ...] }  (dates already confirmed or skipped)

const YEAR_MS = 365.2425 * 24 * 3600 * 1000;

function parseKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addMonths(date, n) {
  return new Date(date.getFullYear(), date.getMonth() + n, date.getDate());
}

/** Amount of a recurring item on a given date (applies yearly step-up from its start). */
export function recurringAmountOn(item, date) {
  const start = parseKey(item.startDate);
  const years = Math.max(0, Math.floor((date - start) / YEAR_MS));
  return (Number(item.amount) || 0) * Math.pow(1 + pct(item.stepUp), years);
}

/** True if the item is still running on `date` (end date / end age). 'retirement' = runs until you retire. */
function activeOn(item, date, dob) {
  if (item.paused) return false;
  if (item.endType === 'date') {
    const end = parseDate(item.endDate);
    return end ? date <= end : true;
  }
  if (item.endType === 'age' && dob) {
    return ageFromDob(dob, date) < Number(item.endAge);
  }
  return true;
}

/** Credits that have fallen due (after the item was added, up to today) and aren't confirmed/skipped yet. */
export function pendingCredits(recurring = [], profile, now = new Date()) {
  const dob = parseDob(profile.dob);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const out = [];
  recurring.forEach((item) => {
    if (item.paused) return;
    const start = parseKey(item.startDate);
    const done = new Set(item.processed || []);
    for (let k = 0; k < 60; k++) {
      const y = start.getFullYear();
      const m = start.getMonth() + k;
      const dim = new Date(y, m + 1, 0).getDate();
      const due = new Date(y, m, Math.min(Number(item.day) || 1, dim));
      if (due <= start) continue;
      if (due > today) break;
      if (!activeOn(item, due, dob)) break;
      const key = dateKey(due);
      if (!done.has(key)) {
        out.push({ itemId: item.id, bucket: item.bucket, date: key, amount: Math.round(recurringAmountOn(item, due)) });
      }
    }
  });
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Total of all running recurring items this month. */
export function monthlyRecurringTotal(recurring = [], profile, now = new Date()) {
  const dob = parseDob(profile.dob);
  return recurring.reduce((s, it) => (activeOn(it, now, dob) ? s + recurringAmountOn(it, now) : s), 0);
}

/**
 * Month-by-month simulation. Each bucket grows at its own rate; recurring items add money
 * every month while active; `extra` (monthly) goes into MF. Calls check(t, total) at each month
 * t = 0..maxMonths; stops when it returns true. Returns { t, total } at stop or end.
 */
function simulate(profile, balances, recurring, extra, maxMonths, now, check, events = []) {
  const dob = parseDob(profile.dob);
  // One-time events → month index (1 = within the next month)
  const evByMonth = {};
  (events || []).forEach((ev) => {
    const d = parseDate(ev.date);
    if (!d || d <= now) return;
    const m = Math.max(1, Math.ceil((d - now) / (YEAR_MS / 12)));
    (evByMonth[m] = evByMonth[m] || []).push(ev);
  });
  const bal = {};
  const rates = {};
  BUCKETS.forEach((b) => {
    bal[b.key] = Number(balances?.[b.key]) || 0;
    rates[b.key] = monthlyRate(bucketRate(profile, b.key));
  });
  const total = () => BUCKETS.reduce((s, b) => s + bal[b.key], 0);
  for (let t = 0; t <= maxMonths; t++) {
    if (check && check(t, total())) return { t, total: total() };
    if (t === maxMonths) break;
    BUCKETS.forEach((b) => (bal[b.key] *= 1 + rates[b.key]));
    const when = addMonths(now, t + 1);
    (recurring || []).forEach((it) => {
      if (activeOn(it, when, dob)) bal[it.bucket] = (bal[it.bucket] || 0) + recurringAmountOn(it, when);
    });
    if (extra) bal.mf += extra;
    (evByMonth[t + 1] || []).forEach((ev) => {
      const amt = Number(ev.amount) || 0;
      if (ev.type === 'in') bal.mf += amt;
      else {
        // Money taken out: from MF first, then FD, PF, NPS
        let left = amt;
        ['mf', 'fd', 'pf', 'nps'].forEach((k) => {
          const take = Math.min(left, Math.max(0, bal[k]));
          bal[k] -= take;
          left -= take;
        });
      }
    });
  }
  return { t: maxMonths, total: total() };
}

/**
 * Corpus needed if you retire `yearsFromNow` years from now, after subtracting income you'll get
 * in retirement (pension, rent…). income: [{ monthly, inflationLinked, startAge }]
 */
export function corpusNeedAt(profile, yearsFromNow, age, income = []) {
  const i = pct(profile.inflation);
  const rPost = pct(profile.postReturn ?? 7);
  const planTill = Number(profile.planTillAge);
  const retireAt = age + yearsFromNow;
  const yearsLeft = planTill - retireAt;
  if (yearsLeft <= 0) return 0;
  const E = Number(profile.monthlyExpense) * 12 * Math.pow(1 + i, yearsFromNow);
  let need = corpusNeeded(E, yearsLeft, rPost, i);
  if (income && income.length) {
    let pv = 0;
    for (let y = 0; y < Math.floor(yearsLeft); y++) {
      const ageY = retireAt + y;
      const expenseY = E * Math.pow(1 + i, y);
      let incY = 0;
      income.forEach((inc) => {
        const start = inc.startAge ? Number(inc.startAge) : 0;
        if (ageY + 1e-9 < start) return;
        const base = (Number(inc.monthly) || 0) * 12;
        incY += inc.inflationLinked ? base * Math.pow(1 + i, yearsFromNow + y) : base;
      });
      pv += Math.min(incY, expenseY) / Math.pow(1 + rPost, y);
    }
    need = Math.max(0, need - pv);
  }
  return need;
}

/** Earliest age at which the money covers the corpus needed if you retired then (null = not before plan-till age). */
function goalAge(profile, balances, recurring, extra, age, now, events, income) {
  const planTill = Number(profile.planTillAge);
  const maxMonths = Math.max(0, Math.floor((planTill - age - 1) * 12));
  let hit = null;
  let prevDiff = null;
  simulate(
    profile,
    balances,
    recurring,
    extra,
    maxMonths,
    now,
    (t, have) => {
      if (planTill - (age + t / 12) < 1) return true;
      const diff = have - corpusNeedAt(profile, t / 12, age, income);
      if (diff >= 0) {
        // Interpolate between last month (short) and this month (enough) → day-level precision
        const frac = t > 0 && prevDiff !== null && prevDiff < 0 ? prevDiff / (prevDiff - diff) : 1;
        hit = t > 0 ? age + (t - 1 + frac) / 12 : age;
        return true;
      }
      prevDiff = diff;
      return false;
    },
    events
  );
  return hit;
}

/** Yearly values for the growth chart: scenarios A/B/C and the corpus needed if you retired that year. */
function chartSeries(profile, balances, active, sip, age, now, events, income, endAge) {
  const years = Math.max(1, Math.ceil(endAge - age));
  const pick = (rec, extra) => {
    const out = [];
    simulate(profile, balances, rec, extra, years * 12, now, (t, have) => {
      if (t % 12 === 0) out.push(have);
      return false;
    }, events);
    return out;
  };
  const A = pick([], 0);
  const B = pick(active, 0);
  const C = pick(active, sip);
  return A.map((_, k) => ({
    age: age + k,
    A: A[k],
    B: B[k],
    C: C[k],
    need: corpusNeedAt(profile, k, age, income),
  }));
}

/**
 * Main plan with three scenarios:
 *  A = current balances only, B = + recurring items until their end dates (the realistic plan),
 *  C = B + suggested extra monthly SIP that closes the gap by the target age.
 * entries: [{ date, amount, bucket, auto? }]  (auto = confirmed recurring credit)
 */
export function computePlan(profile, balances, entries = [], now = new Date(), recurring = [], extras = {}) {
  const events = extras.events || [];
  const income = extras.income || [];
  const dob = parseDob(profile.dob);
  const age = dob ? ageFromDob(dob, now) : 0;
  const r = pct(profile.expectedReturn);
  const i = pct(profile.inflation);
  const rPost = pct(profile.postReturn ?? 7);
  const retireAge = Number(profile.retireAge);
  const planTill = Number(profile.planTillAge);

  const yearsToRetire = Math.max(0, retireAge - age);
  const months = Math.max(0, Math.round(yearsToRetire * 12));
  const retirementYears = Math.max(0, planTill - retireAge);

  const monthlyExpenseAtRetirement = Number(profile.monthlyExpense) * Math.pow(1 + i, yearsToRetire);
  const corpus = corpusNeedAt(profile, yearsToRetire, age, income);
  const corpusWithoutIncome = corpusNeeded(monthlyExpenseAtRetirement * 12, retirementYears, rPost, i);

  const active = (recurring || []).filter((it) => !it.paused);
  const valueA = simulate(profile, balances, [], 0, months, now, null, events).total;
  const valueB = simulate(profile, balances, active, 0, months, now, null, events).total;
  const gap = Math.max(0, corpus - valueB);

  // Extra needed on top of recurring items
  const lumpSum = gap / Math.pow(1 + r, yearsToRetire);
  const rm = monthlyRate(r);
  let sip = 0;
  if (gap > 0 && months > 0) sip = rm === 0 ? gap / months : (gap * rm) / (Math.pow(1 + rm, months) - 1);
  else if (gap > 0) sip = gap;

  const goalA = goalAge(profile, balances, [], 0, age, now, events, income);
  const goalB = goalAge(profile, balances, active, 0, age, now, events, income);
  const goalC = gap > 0 ? goalAge(profile, balances, active, sip, age, now, events, income) : goalB;

  const chartEnd = Math.min(planTill - 1, Math.max(retireAge, goalB || retireAge, goalA && goalA < planTill ? Math.min(goalA, retireAge + 10) : retireAge) + 1);
  const chart = extras.withChart ? chartSeries(profile, balances, active, sip, age, now, events, income, chartEnd) : [];

  // Daily target = extra SIP spread over this month; only manual (non-auto) entries count against it
  const manual = entries.filter((e) => !e.auto && !e.goalId);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyTarget = sip / daysInMonth;
  const todayKey = dateKey(now);
  const loggedToday = manual.filter((e) => e.date === todayKey).reduce((s, e) => s + Number(e.amount), 0);
  const monthPrefix = todayKey.slice(0, 7);
  const loggedThisMonth = manual.filter((e) => e.date.startsWith(monthPrefix)).reduce((s, e) => s + Number(e.amount), 0);

  // How much closer retirement got thanks to this month's extra investments
  let daysCloser = 0;
  if (loggedThisMonth > 0 && goalB !== null) {
    const without = { ...balances };
    manual
      .filter((e) => e.date.startsWith(monthPrefix))
      .forEach((e) => {
        without[e.bucket] = Math.max(0, (Number(without[e.bucket]) || 0) - Number(e.amount));
      });
    const goalWithout = goalAge(profile, without, active, 0, age, now, events, income);
    if (goalWithout !== null) daysCloser = Math.max(0, Math.round((goalWithout - goalB) * 365.25));
  }

  // Recurring items that stop before retirement (for the home-screen note)
  const endingEarly = active
    .filter((it) => it.endType !== 'retirement')
    .map((it) => ({ bucket: it.bucket, label: it.endType === 'age' ? `age ${it.endAge}` : it.endDate }));

  return {
    age,
    yearsToRetire,
    months,
    retirementYears,
    monthlyExpenseAtRetirement,
    corpus,
    corpusWithoutIncome,
    incomeSaves: Math.max(0, corpusWithoutIncome - corpus),
    chart,
    projected: valueB,
    gap,
    lumpSum,
    sip,
    dailyTarget,
    loggedToday,
    remainingToday: Math.max(0, dailyTarget - loggedToday),
    loggedThisMonth,
    remainingThisMonth: Math.max(0, sip - loggedThisMonth),
    aboveTarget: Math.max(0, loggedThisMonth - sip),
    daysCloser,
    progress: corpus > 0 ? Math.min(1, valueB / corpus) : 1,
    recurringMonthly: monthlyRecurringTotal(active, profile, now),
    endingEarly,
    scenarios: {
      A: { goalAge: goalA, value: valueA },
      B: { goalAge: goalB, value: valueB },
      C: { goalAge: goalC, value: valueB + (gap > 0 ? gap : 0), extra: sip, lumpSum },
    },
    goalAge: goalB, // headline = realistic plan
    goalDiffYears: goalB === null ? null : goalB - retireAge,
  };
}

export function dateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Returns an error string, or null if the profile is valid. */
export function validateProfile(p) {
  const n = (v) => Number(v);
  if (!(n(p.monthlyExpense) > 0)) return 'Enter your current monthly expense.';
  if (!(n(p.expectedReturn) > 0 && n(p.expectedReturn) < 30)) return 'Expected return should be between 0 and 30%.';
  if (!(n(p.inflation) >= 0 && n(p.inflation) < 20)) return 'Inflation should be between 0 and 20%.';
  if (!(n(p.postReturn) > 0 && n(p.postReturn) < 30)) return 'Post-retirement return should be between 0 and 30%.';
  const dob = parseDob(p.dob);
  if (!dob) return 'Enter date of birth as DD-MM-YYYY.';
  const age = ageFromDob(dob);
  if (age < 15 || age > 90) return 'Please check your date of birth.';
  if (!(n(p.retireAge) > age)) return 'Retirement age must be more than your current age.';
  if (!(n(p.planTillAge) > n(p.retireAge))) return '"Plan till age" must be more than retirement age.';
  if (n(p.planTillAge) > 110) return '"Plan till age" should be 110 or less.';
  return null;
}

// ─── Other goals (education, marriage, house…) ────────────────────────────────
// goal: { id, name, target (today's money), date 'DD-MM-YYYY', saved, monthly, inflate (bool), growth (%) }
export function goalPlan(goal, profile, now = new Date(), entries = []) {
  const date = parseDate(goal.date);
  const years = date ? Math.max(0, (date - now) / YEAR_MS) : 0;
  const months = Math.max(0, Math.round(years * 12));
  const i = pct(profile.inflation);
  const r = goal.growth !== undefined && goal.growth !== '' ? pct(goal.growth) : pct(profile.expectedReturn);
  const rm = monthlyRate(r);
  const futureCost = (Number(goal.target) || 0) * (goal.inflate === false ? 1 : Math.pow(1 + i, years));
  const savedFV = (Number(goal.saved) || 0) * Math.pow(1 + r, years);
  const monthly = Number(goal.monthly) || 0;
  const sipFV = months > 0 ? (rm === 0 ? monthly * months : monthly * ((Math.pow(1 + rm, months) - 1) / rm)) : 0;
  const projected = savedFV + sipFV;
  const shortfall = Math.max(0, futureCost - projected);
  let requiredExtra = 0;
  if (shortfall > 0) requiredExtra = months > 0 ? (rm === 0 ? shortfall / months : (shortfall * rm) / (Math.pow(1 + rm, months) - 1)) : shortfall;
  // This month: contributions logged for this goal, and the monthly target as it stood at the start of the month
  const mk = dateKey(now).slice(0, 7);
  const goalEntries = entries.filter((e) => e.goalId === goal.id);
  const thisMonth = goalEntries.filter((e) => e.date.startsWith(mk)).reduce((s, e) => s + Number(e.amount), 0);
  const startSaved = Math.max(0, (Number(goal.saved) || 0) - thisMonth);
  const startFV = startSaved * Math.pow(1 + r, years) + sipFV;
  const startShort = Math.max(0, futureCost - startFV);
  let startExtra = 0;
  if (startShort > 0) startExtra = months > 0 ? (rm === 0 ? startShort / months : (startShort * rm) / (Math.pow(1 + rm, months) - 1)) : startShort;
  const monthTarget = monthly + startExtra;

  // When will the goal be reached at the current pace (saved + monthly)? Day-precise.
  const reachYearsFor = (start) => {
    let bal = start;
    let prev = null;
    for (let t = 0; t <= 600; t++) {
      const cost = (Number(goal.target) || 0) * (goal.inflate === false ? 1 : Math.pow(1 + i, t / 12));
      const diff = bal - cost;
      if (diff >= 0) {
        const frac = t > 0 && prev !== null && prev < 0 ? prev / (prev - diff) : 1;
        return t > 0 ? (t - 1 + frac) / 12 : 0;
      }
      prev = diff;
      bal = bal * (1 + rm) + monthly;
    }
    return null;
  };
  const reachYears = reachYearsFor(Number(goal.saved) || 0);
  const reachWithout = thisMonth > 0 ? reachYearsFor(startSaved) : reachYears;
  const goalDaysCloser =
    reachYears !== null && reachWithout !== null ? Math.max(0, Math.round((reachWithout - reachYears) * 365.25)) : 0;
  const reachDate = reachYears === null ? null : new Date(now.getTime() + reachYears * YEAR_MS);

  return {
    reachYears, // null = not reachable within 50 years at the current pace
    reachDate,
    diffYears: reachYears === null ? null : reachYears - years, // + = later than needed
    daysCloser: goalDaysCloser,
    thisMonth,
    monthTarget,
    contributions: goalEntries.slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
    years,
    months,
    futureCost,
    projected,
    shortfall,
    requiredExtra, // on top of what you already put in monthly
    onTrack: shortfall <= 0,
    progress: futureCost > 0 ? Math.min(1, projected / futureCost) : 1,
  };
}

// ─── Monthly snapshots, streak and summary ────────────────────────────────────
export const monthKey = (d = new Date()) => dateKey(d).slice(0, 7);

function prevMonthKey(key, n = 1) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 - n, 1));
}

/** Months in a row (ending last month, plus this month if already met) where extra invested ≥ that month's target. */
export function monthStreak(entries = [], snapshots = {}, now = new Date()) {
  const manualByMonth = {};
  entries.filter((e) => !e.auto && !e.goalId).forEach((e) => {
    const k = e.date.slice(0, 7);
    manualByMonth[k] = (manualByMonth[k] || 0) + Number(e.amount);
  });
  const met = (k) => {
    const snap = snapshots[k];
    if (!snap) return false;
    return (manualByMonth[k] || 0) >= (snap.target || 0) * 0.999;
  };
  const cur = monthKey(now);
  let streak = 0;
  for (let n = 1; n < 120; n++) {
    const k = prevMonthKey(cur, n);
    if (!snapshots[k]) break;
    if (!met(k)) break;
    streak++;
  }
  if (snapshots[cur] && snapshots[cur].target > 0 && met(cur)) streak++;
  return streak;
}

/** Last month's summary: total invested (auto + extra) and how many months closer the goal moved. */
export function lastMonthSummary(entries = [], snapshots = {}, currentGoalAge, now = new Date()) {
  const last = prevMonthKey(monthKey(now));
  const invested = entries.filter((e) => !e.goalId && e.date.startsWith(last)).reduce((s, e) => s + Number(e.amount), 0);
  const snap = snapshots[last];
  let monthsCloser = null;
  if (snap && snap.goalAge != null && currentGoalAge != null) {
    monthsCloser = Math.round((snap.goalAge - currentGoalAge) * 12);
  }
  return { month: last, invested, monthsCloser };
}

/** Convert a future amount to today's money. */
export function toTodaysMoney(value, yearsFromNow, inflationPct) {
  return value / Math.pow(1 + pct(inflationPct), Math.max(0, yearsFromNow));
}

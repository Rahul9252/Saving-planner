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
function simulate(profile, balances, recurring, extra, maxMonths, now, check) {
  const dob = parseDob(profile.dob);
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
  }
  return { t: maxMonths, total: total() };
}

/** Earliest age at which the money covers the corpus needed if you retired then (null = not before plan-till age). */
function goalAge(profile, balances, recurring, extra, age, now) {
  const i = pct(profile.inflation);
  const rPost = pct(profile.postReturn ?? 7);
  const planTill = Number(profile.planTillAge);
  const maxMonths = Math.max(0, Math.floor((planTill - age - 1) * 12));
  let hit = null;
  simulate(profile, balances, recurring, extra, maxMonths, now, (t, have) => {
    const yearsLeft = planTill - (age + t / 12);
    if (yearsLeft < 1) return true;
    const need = corpusNeeded(Number(profile.monthlyExpense) * 12 * Math.pow(1 + i, t / 12), yearsLeft, rPost, i);
    if (have >= need) {
      hit = age + t / 12;
      return true;
    }
    return false;
  });
  return hit;
}

/**
 * Main plan with three scenarios:
 *  A = current balances only, B = + recurring items until their end dates (the realistic plan),
 *  C = B + suggested extra monthly SIP that closes the gap by the target age.
 * entries: [{ date, amount, bucket, auto? }]  (auto = confirmed recurring credit)
 */
export function computePlan(profile, balances, entries = [], now = new Date(), recurring = []) {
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
  const corpus = corpusNeeded(monthlyExpenseAtRetirement * 12, retirementYears, rPost, i);

  const active = (recurring || []).filter((it) => !it.paused);
  const valueA = simulate(profile, balances, [], 0, months, now).total;
  const valueB = simulate(profile, balances, active, 0, months, now).total;
  const gap = Math.max(0, corpus - valueB);

  // Extra needed on top of recurring items
  const lumpSum = gap / Math.pow(1 + r, yearsToRetire);
  const rm = monthlyRate(r);
  let sip = 0;
  if (gap > 0 && months > 0) sip = rm === 0 ? gap / months : (gap * rm) / (Math.pow(1 + rm, months) - 1);
  else if (gap > 0) sip = gap;

  const goalA = goalAge(profile, balances, [], 0, age, now);
  const goalB = goalAge(profile, balances, active, 0, age, now);
  const goalC = gap > 0 ? goalAge(profile, balances, active, sip, age, now) : goalB;

  // Daily target = extra SIP spread over this month; only manual (non-auto) entries count against it
  const manual = entries.filter((e) => !e.auto);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyTarget = sip / daysInMonth;
  const todayKey = dateKey(now);
  const loggedToday = manual.filter((e) => e.date === todayKey).reduce((s, e) => s + Number(e.amount), 0);
  const monthPrefix = todayKey.slice(0, 7);
  const loggedThisMonth = manual.filter((e) => e.date.startsWith(monthPrefix)).reduce((s, e) => s + Number(e.amount), 0);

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
    projected: valueB,
    gap,
    lumpSum,
    sip,
    dailyTarget,
    loggedToday,
    remainingToday: Math.max(0, dailyTarget - loggedToday),
    loggedThisMonth,
    remainingThisMonth: Math.max(0, sip - loggedThisMonth),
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

// All money maths for RetireReady. Pure functions — no React, easy to test.
// Rates are entered as percentages (e.g. 12 = 12% per year).

export const BUCKETS = [
  { key: 'pf', label: 'PF / EPF', defaultRate: 8.25 },
  { key: 'nps', label: 'NPS', defaultRate: 10 },
  { key: 'mf', label: 'Mutual Funds', defaultRate: null }, // null = use expected return
  { key: 'fd', label: 'Fixed Deposit', defaultRate: 7 },
];

const pct = (x) => (Number(x) || 0) / 100;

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

/**
 * Main plan.
 * profile: { monthlyExpense, expectedReturn, inflation, postReturn, dob, retireAge, planTillAge, rates }
 * balances: { pf, nps, mf, fd }
 * entries: [{ date: 'YYYY-MM-DD', amount, bucket }]
 */
export function computePlan(profile, balances, entries = [], now = new Date()) {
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
  const projected = futureValueOfBalances(profile, balances, yearsToRetire);
  const gap = Math.max(0, corpus - projected);

  // Lump sum invested today at the expected return
  const lumpSum = gap / Math.pow(1 + r, yearsToRetire);

  // Monthly SIP (invested at the start of each month)
  const rm = monthlyRate(r);
  let sip = 0;
  if (gap > 0 && months > 0) {
    sip = rm === 0 ? gap / months : (gap * rm) / ((Math.pow(1 + rm, months) - 1) * (1 + rm));
  } else if (gap > 0) {
    sip = gap; // already at/after retirement age
  }

  // Daily target: this month's SIP spread over the days of the month
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyTarget = sip / daysInMonth;
  const todayKey = dateKey(now);
  const loggedToday = entries.filter((e) => e.date === todayKey).reduce((s, e) => s + Number(e.amount), 0);
  const monthPrefix = todayKey.slice(0, 7);
  const loggedThisMonth = entries
    .filter((e) => e.date.startsWith(monthPrefix))
    .reduce((s, e) => s + Number(e.amount), 0);

  // Current pace = what you actually logged in the last 30 days
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 30);
  const pace = entries
    .filter((e) => new Date(e.date) >= cutoff)
    .reduce((s, e) => s + Number(e.amount), 0);

  const goal = timeToGoal(profile, balances, pace, age, now);

  return {
    age,
    yearsToRetire,
    months,
    retirementYears,
    monthlyExpenseAtRetirement,
    corpus,
    projected,
    gap,
    lumpSum,
    sip,
    dailyTarget,
    loggedToday,
    remainingToday: Math.max(0, dailyTarget - loggedToday),
    loggedThisMonth,
    remainingThisMonth: Math.max(0, sip - loggedThisMonth),
    progress: corpus > 0 ? Math.min(1, projected / corpus) : 1,
    monthlyPace: pace,
    goalAge: goal.age, // null = not reachable before plan-till age
    goalDiffYears: goal.age === null ? null : goal.age - retireAge, // + = later than target
  };
}

/**
 * Month-by-month simulation: grow each bucket at its own rate, add the current monthly
 * pace (into MF, i.e. at the expected return), and stop when the money covers the
 * corpus needed if you retired at that moment.
 */
export function timeToGoal(profile, balances, monthlyPace, age, now = new Date()) {
  const i = pct(profile.inflation);
  const rPost = pct(profile.postReturn ?? 7);
  const planTill = Number(profile.planTillAge);
  const mfRate = monthlyRate(pct(profile.expectedReturn));
  const bal = {};
  const rates = {};
  BUCKETS.forEach((b) => {
    bal[b.key] = Number(balances?.[b.key]) || 0;
    rates[b.key] = monthlyRate(bucketRate(profile, b.key));
  });
  const maxMonths = Math.max(0, Math.floor((planTill - age) * 12));
  for (let t = 0; t <= maxMonths; t++) {
    const years = t / 12;
    const yearsLeft = planTill - (age + years);
    if (yearsLeft < 1) break;
    const need = corpusNeeded(
      Number(profile.monthlyExpense) * 12 * Math.pow(1 + i, years),
      yearsLeft,
      rPost,
      i
    );
    const have = BUCKETS.reduce((s, b) => s + bal[b.key], 0);
    if (have >= need) return { age: age + years, months: t };
    BUCKETS.forEach((b) => (bal[b.key] *= 1 + rates[b.key]));
    bal.mf += monthlyPace * (1 + mfRate);
  }
  return { age: null, months: null };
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

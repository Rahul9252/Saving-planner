// Everything is stored on the phone in SQLite (via expo-sqlite's key-value store).
import Storage from 'expo-sqlite/kv-store';

const KEY = 'retireready.state.v1';

export const DEFAULT_STATE = {
  onboarded: false,
  profile: {
    monthlyExpense: '',
    expectedReturn: '12',
    inflation: '6',
    postReturn: '7',
    dob: '',
    retireAge: '58',
    planTillAge: '85',
    rates: { pf: '8.25', nps: '10', mf: '', fd: '7' }, // mf blank = use expected return
  },
  balances: { pf: '', nps: '', mf: '', fd: '' },
  entries: [], // { id, date: 'YYYY-MM-DD', amount, bucket, auto? }
  recurring: [], // monthly auto-investments (see calc.js)
  events: [], // one-time future money in/out: { id, type: 'in'|'out', label, amount, date }
  income: [], // income after retirement: { id, label, monthly, inflationLinked, startAge }
  goals: [], // other goals: { id, name, target, date, saved, monthly, inflate }
  snapshots: {}, // 'YYYY-MM' -> { target, goalAge } (for streak + monthly summary)
  tasks: [], // to-do: { id, title, note, done, createdAt, completedAt?, comment? }
  money: [], // expense tracker: { id, type: 'income'|'expense', amount, note, at, fromExpected? }
  expected: [], // income not received yet: { id, amount (still pending), original, note, due 'DD-MM-YYYY'|'', createdAt }
  library: [], // uploaded PDFs: { id, title, name (file in app storage), page, pages, addedAt, openedAt }
  study: { done: {}, custom: {}, pdfs: [] }, // RAS / EO-RO ticks (topic id -> time), own topics, saved PDF links
  settings: {
    morningOn: true, // weekly nudge
    weeklyDay: 0, // 0 = Sunday
    morningHour: 7,
    creditRemindersOn: true,
    eveningOn: false,
    eveningHour: 21,
    adTestMode: false,
    todaysMoney: false,
    appLock: false,
    chartUnlockedUntil: 0,
    hiddenTabs: [], // tab keys hidden from the bottom bar (see tabs.js)
    todoReminders: true, // 9 AM push on days a pending to-do is due
    paymentReminders: true, // 9 AM push when an expected payment is due / late
  },
};

/** Fill in any missing fields (older saves, restored backups) with defaults. */
export function normalizeState(s) {
  if (!s) return DEFAULT_STATE;
  return {
    ...DEFAULT_STATE,
    ...s,
    profile: { ...DEFAULT_STATE.profile, ...s.profile, rates: { ...DEFAULT_STATE.profile.rates, ...(s.profile && s.profile.rates) } },
    balances: { ...DEFAULT_STATE.balances, ...s.balances },
    settings: normalizeSettings({ ...DEFAULT_STATE.settings, ...s.settings }),
    entries: s.entries || [],
    recurring: s.recurring || [],
    events: s.events || [],
    income: s.income || [],
    goals: s.goals || [],
    snapshots: s.snapshots || {},
    tasks: s.tasks || [],
    money: s.money || [],
    expected: s.expected || [],
    study: { ...DEFAULT_STATE.study, ...s.study },
    library: Array.isArray(s.library) ? s.library : [],
  };
}

// The old "Show Market tab" switch now lives in hiddenTabs.
function normalizeSettings(st) {
  const hidden = Array.isArray(st.hiddenTabs) ? st.hiddenTabs : [];
  const { marketTab, ...rest } = st;
  return { ...rest, hiddenTabs: marketTab === false && !hidden.includes('market') ? [...hidden, 'market'] : hidden };
}

export async function loadState() {
  try {
    const raw = await Storage.getItem(KEY);
    if (!raw) return DEFAULT_STATE;
    return normalizeState(JSON.parse(raw));
  } catch {
    return DEFAULT_STATE;
  }
}

export async function saveState(state) {
  try {
    await Storage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Save failed', e);
  }
}

export async function resetState() {
  await Storage.removeItem(KEY);
}

/** Basic check that an imported backup looks like RetireReady data. */
export function isValidBackup(obj) {
  return !!(obj && typeof obj === 'object' && obj.app === 'RetireReady' && obj.data && obj.data.profile && obj.data.balances);
}

export function makeBackup(state) {
  return JSON.stringify({ app: 'RetireReady', version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2);
}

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
  settings: { morningOn: true, eveningOn: true, morningHour: 7, eveningHour: 21, adTestMode: false },
};

export async function loadState() {
  try {
    const raw = await Storage.getItem(KEY);
    if (!raw) return DEFAULT_STATE;
    const s = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...s,
      profile: { ...DEFAULT_STATE.profile, ...s.profile, rates: { ...DEFAULT_STATE.profile.rates, ...s.profile?.rates } },
      balances: { ...DEFAULT_STATE.balances, ...s.balances },
      settings: { ...DEFAULT_STATE.settings, ...s.settings },
      entries: s.entries || [],
      recurring: s.recurring || [],
    };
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

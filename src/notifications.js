import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { computePlan, pendingCredits, dateKey } from './calc';
import { formatINR } from './format';
import { QUOTES, EVENING_LINES, pick } from './quotes';
import { parseDue } from './todoDates';

const CHANNEL = 'daily-target';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Daily investment target',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return req.granted || req.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED;
}

/**
 * Cancels everything and schedules, in the phone's local time zone:
 *  - a weekly nudge with this month's extra target (next 6 weeks)
 *  - a reminder on each PF / NPS / SIP due date (next 6 weeks)
 *  - optional daily evening "log it" reminder (next 7 days)
 * Called on app open and after every change. iOS allows 64 pending notifications, so we stay under 60.
 */
/** 9 AM to-do reminders for the next 30 days: tasks due that day, plus pending ones overdue by up to 7 days. */
export function todoJobs(state, now = new Date()) {
  const { settings } = state;
  if (settings.todoReminders === false || (settings.hiddenTabs || []).includes('todo')) return [];
  const dated = (state.tasks || [])
    .filter((t) => !t.done && parseDue(t.due))
    .map((t) => ({ title: t.title, day: parseDue(t.due) }));
  if (!dated.length) return [];
  const names = (list) => {
    const shown = list.slice(0, 3).map((t) => t.title).join(', ');
    return list.length > 3 ? `${shown} +${list.length - 3} more` : shown;
  };
  const jobs = [];
  for (let i = 0; i < 30; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0, 0, 0);
    if (when <= now) continue;
    const today = dated.filter((t) => t.day.getTime() === day.getTime());
    const overdue = dated.filter((t) => {
      const late = Math.round((day - t.day) / 86400000);
      return late >= 1 && late <= 7;
    });
    if (!today.length && !overdue.length) continue;
    const parts = [];
    if (today.length) parts.push(`${today.length} due today: ${names(today)}`);
    if (overdue.length) parts.push(`${overdue.length} overdue: ${names(overdue)}`);
    jobs.push({ date: when, title: '📋 To-do for today', body: parts.join(' · ') });
  }
  return jobs;
}

/** 9 AM payment reminders: on the expected date, then every 7 days while unpaid (up to 4 weeks late). */
export function paymentJobs(state, now = new Date()) {
  const { settings } = state;
  if (settings.paymentReminders === false || (settings.hiddenTabs || []).includes('expense')) return [];
  const byDay = {};
  (state.expected || []).forEach((x) => {
    const due = parseDue(x.due);
    if (!due) return;
    for (let late = 0; late <= 28; late += 7) {
      const when = new Date(due.getFullYear(), due.getMonth(), due.getDate() + late, 9, 0, 0, 0);
      if (when <= now || when - now > 60 * 86400000) continue;
      const key = when.getTime();
      (byDay[key] = byDay[key] || []).push({ x, late });
    }
  });
  return Object.keys(byDay).map((key) => {
    const items = byDay[key];
    const line = ({ x, late }) => `${x.note || 'Payment'} ${formatINR(x.amount)}${late ? ` (${late} days late)` : ''}`;
    const anyToday = items.some((i) => i.late === 0);
    return {
      date: new Date(Number(key)),
      title: items.length === 1 ? (anyToday ? '💸 Payment due today' : '💸 Still waiting for a payment') : `💸 ${items.length} payments to follow up`,
      body: items.length === 1 ? `${line(items[0])}. Mark it received in the Expense tab when it arrives.` : items.map(line).join(' · '),
    };
  });
}

// Calls can overlap (every state change triggers one). Run them one at a time and
// skip straight to the newest state so notifications never get scheduled twice.
let chain = Promise.resolve();
let latest = null;
export function rescheduleAll(state) {
  latest = state;
  chain = chain.then(() => {
    if (!latest) return;
    const s = latest;
    latest = null;
    return reschedule(s);
  });
  return chain;
}

async function reschedule(state) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = new Date();
    const jobs = [...todoJobs(state, now), ...paymentJobs(state, now)];
    // Don't ask for notification permission until something actually needs it
    if (!state.onboarded && !jobs.length) return;
    const ok = await ensurePermission();
    if (!ok) return;
    const { settings } = state;
    const extras = { events: state.events || [], income: state.income || [] };
    const at = (day, hour) => {
      const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
      return d;
    };

    // Weekly nudge
    if (state.onboarded && settings.morningOn) {
      const wd = settings.weeklyDay ?? 0;
      let first = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      while (first.getDay() !== wd || at(first, settings.morningHour) <= now) first.setDate(first.getDate() + 1);
      for (let w = 0; w < 6; w++) {
        const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 7 * w);
        const plan = computePlan(state.profile, state.balances, state.entries, day, state.recurring || [], extras);
        const seed = day.getFullYear() * 400 + day.getMonth() * 32 + day.getDate();
        const body =
          plan.sip <= 0
            ? `You're on track for your retirement goal! 🎉 ${pick(QUOTES, seed)}`
            : plan.remainingThisMonth <= 0
            ? `This month's extra target is done ✅ ${pick(QUOTES, seed)}`
            : `${formatINR(plan.remainingThisMonth)} left of this month's extra target (on top of your PF/NPS/SIP). ${pick(QUOTES, seed)}`;
        jobs.push({ date: at(day, settings.morningHour), title: 'Your weekly money check ☀️', body });
      }
    }

    // Due-date reminders for auto-investments
    if (state.onboarded && settings.creditRemindersOn !== false && (state.recurring || []).length) {
      const until = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 42);
      const upcoming = pendingCredits(
        state.recurring.map((r) => ({ ...r, startDate: dateKey(now), processed: [] })),
        state.profile,
        until
      );
      const byDate = {};
      upcoming.forEach((p) => (byDate[p.date] = byDate[p.date] || []).push(p));
      Object.keys(byDate).forEach((key) => {
        const [y, m, d] = key.split('-').map(Number);
        const when = new Date(y, m - 1, d, settings.morningHour, 0, 0, 0);
        if (when <= now) return;
        const list = byDate[key].map((p) => `${p.bucket.toUpperCase()} ${formatINR(p.amount)}`).join(', ');
        jobs.push({ date: when, title: 'Auto-investment due today', body: `${list}. Open the app to confirm it.` });
      });
    }

    // Optional daily evening reminder
    if (state.onboarded && settings.eveningOn) {
      for (let d = 0; d < 7; d++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
        const when = at(day, settings.eveningHour);
        if (when <= now) continue;
        const seed = day.getFullYear() * 400 + day.getMonth() * 32 + day.getDate();
        jobs.push({ date: when, title: 'Log today’s investment', body: pick(EVENING_LINES, seed) });
      }
    }

    jobs.sort((a, b) => a.date - b.date);
    for (const j of jobs.slice(0, 58)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: j.title, body: j.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: j.date, channelId: CHANNEL },
      });
    }
  } catch (e) {
    console.warn('Scheduling failed', e);
  }
}

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { computePlan, pendingCredits, dateKey } from './calc';
import { formatINR } from './format';
import { QUOTES, EVENING_LINES, pick } from './quotes';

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
export async function rescheduleAll(state) {
  try {
    const ok = await ensurePermission();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!ok || !state.onboarded) return;
    const { settings } = state;
    const now = new Date();
    const extras = { events: state.events || [], income: state.income || [] };
    const jobs = [];
    const at = (day, hour) => {
      const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
      return d;
    };

    // Weekly nudge
    if (settings.morningOn) {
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
    if (settings.creditRemindersOn !== false && (state.recurring || []).length) {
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
    if (settings.eveningOn) {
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

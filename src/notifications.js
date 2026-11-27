import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { computePlan } from './calc';
import { formatINR } from './format';
import { QUOTES, EVENING_LINES, pick } from './quotes';

const CHANNEL = 'daily-target';
const DAYS_AHEAD = 7; // the amount is fixed at scheduling time, so we keep a rolling week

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
 * Cancels everything and schedules the next 7 days of morning (target) and
 * evening (log reminder) notifications in the phone's local time zone.
 * Called on app open, after logging, and after editing the plan.
 */
export async function rescheduleAll(state) {
  try {
    const ok = await ensurePermission();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!ok || !state.onboarded) return;
    const { settings } = state;
    const now = new Date();

    for (let d = 0; d < DAYS_AHEAD; d++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      const plan = computePlan(state.profile, state.balances, state.entries, day, state.recurring || []);
      const seed = day.getFullYear() * 400 + day.getMonth() * 32 + day.getDate();

      if (settings.morningOn) {
        const at = new Date(day);
        at.setHours(settings.morningHour, 0, 0, 0);
        if (at > now) {
          const amount = d === 0 ? plan.remainingToday : plan.dailyTarget;
          const body =
            plan.sip <= 0
              ? `You're on track for your goal! 🎉 ${pick(QUOTES, seed)}`
              : `Today's extra target: ${formatINR(amount)} (on top of your PF/NPS/SIP). ${pick(QUOTES, seed)}`;
          await Notifications.scheduleNotificationAsync({
            content: { title: 'Good morning! ☀️ Your retirement goal', body },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
          });
        }
      }

      if (settings.eveningOn) {
        const at = new Date(day);
        at.setHours(settings.eveningHour, 0, 0, 0);
        if (at > now) {
          await Notifications.scheduleNotificationAsync({
            content: { title: 'Log today’s investment', body: pick(EVENING_LINES, seed) },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
          });
        }
      }
    }
  } catch (e) {
    console.warn('Scheduling failed', e);
  }
}

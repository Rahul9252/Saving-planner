export const QUOTES = [
  'Small amounts, every single day, become a fortune. Keep going! 💪',
  'Your future self is cheering for you right now. 🙌',
  'Compounding rewards the patient. Today counts. 🌱',
  "The best time to invest was yesterday. The next best time is today. ⏰",
  'Every rupee you invest today works for you for years. 🚀',
  "Discipline beats timing. Show up today. ✅",
  'Freedom is built one deposit at a time. 🏗️',
  "You're not saving money, you're buying your freedom. 🕊️",
  'Consistency is your superpower. Use it today. ⚡',
  'Retire on your terms, not the calendar’s. 🎯',
  "A little today means a lot later. Don't skip it! 📈",
  'Rich is a habit. Build it daily. 🔁',
  'Your goal is closer than yesterday. Take one more step. 👣',
  'Invest first, spend what is left. 🧠',
];

export const EVENING_LINES = [
  'How much did you invest today? Log it and see your goal move closer. 📊',
  "Quick check-in: log today's investment before bed. 🌙",
  'Did you hit today’s target? Log it to recalculate your plan. ✍️',
];

export function pick(list, seed) {
  return list[Math.abs(seed) % list.length];
}

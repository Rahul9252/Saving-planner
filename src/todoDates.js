// Due dates for to-dos are stored as 'DD-MM-YYYY' text (same as DateField).
export function parseDue(t) {
  const m = String(t || '').match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Whole days from `from` (default today) to the due date: 0 = today, -1 = yesterday. null if no date. */
export function daysUntil(due, from = new Date()) {
  const d = parseDue(due);
  if (!d) return null;
  return Math.round((startOfDay(d) - startOfDay(from)) / 86400000);
}

export function dueLabel(due) {
  const n = daysUntil(due);
  if (n === null) return null;
  if (n === 0) return { text: 'Today', tone: 'warn' };
  if (n === 1) return { text: 'Tomorrow', tone: 'normal' };
  if (n < 0) return { text: `Overdue · ${parseDue(due).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, tone: 'bad' };
  return { text: parseDue(due).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }), tone: 'normal' };
}

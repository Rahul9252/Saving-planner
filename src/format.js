// Indian number formatting: 12,50,000 and short form ₹12.5 L / ₹1.2 Cr

export function formatINR(value, { decimals = 0 } = {}) {
  const n = Number(value) || 0;
  const neg = n < 0;
  const fixed = Math.abs(n).toFixed(decimals);
  const [intPart, dec] = fixed.split('.');
  let out;
  if (intPart.length <= 3) {
    out = intPart;
  } else {
    const last3 = intPart.slice(-3);
    const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    out = `${rest},${last3}`;
  }
  return `${neg ? '-' : ''}₹${out}${dec ? '.' + dec : ''}`;
}

export function formatShort(value) {
  const n = Math.abs(Number(value) || 0);
  const sign = Number(value) < 0 ? '-' : '';
  if (n >= 1e7) return `${sign}₹${trim(n / 1e7)} Cr`;
  if (n >= 1e5) return `${sign}₹${trim(n / 1e5)} L`;
  return formatINR(value);
}

function trim(x) {
  return x >= 100 ? x.toFixed(0) : x.toFixed(2).replace(/\.?0+$/, '');
}

export function formatYears(y) {
  const total = Math.round(Math.abs(y) * 12);
  const yrs = Math.floor(total / 12);
  const mos = total % 12;
  const parts = [];
  if (yrs) parts.push(`${yrs} yr${yrs > 1 ? 's' : ''}`);
  if (mos) parts.push(`${mos} mo`);
  return parts.length ? parts.join(' ') : '0 mo';
}

// Market data, fetched by the phone when the Market tab is opened or refreshed. Free sources:
//  - NSE (nseindia.com): FII/DII cash-market activity + all NSE indices
//  - Yahoo Finance: Sensex (BSE), and a fallback for the key NSE indices if NSE doesn't respond
// Both are unofficial website feeds for personal reference; they can change without notice.
import Storage from 'expo-sqlite/kv-store';

const CACHE_KEY = 'retireready.market.v1';
const NSE = 'https://www.nseindia.com';
const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const num = (v) => {
  if (v === null || v === undefined) return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

function withTimeout(promise, ms = 12000) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('Timed out')), ms))]);
}

// NSE needs its cookies first (set when a page is opened), like a browser visit.
// Some data (e.g. stocks of an index) also wants the page that shows it to be opened first.
let nseWarm = 0;
async function openPage(pagePath) {
  await withTimeout(
    fetch(`${NSE}${pagePath}`, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-IN,en;q=0.9' },
    })
  );
}
async function nseGet(path, pagePath = '/') {
  const call = () =>
    withTimeout(
      fetch(`${NSE}${path}`, {
        headers: {
          'User-Agent': UA,
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': 'en-IN,en;q=0.9',
          Referer: `${NSE}${pagePath}`,
        },
      })
    );
  if (Date.now() - nseWarm > 5 * 60 * 1000) {
    await openPage('/');
    nseWarm = Date.now();
  }
  if (pagePath !== '/') await openPage(pagePath).catch(() => {});
  let res = await call();
  if (!res.ok && [401, 403, 404].includes(res.status)) {
    // Refresh cookies the way a browser would, then try once more
    await openPage('/').catch(() => {});
    if (pagePath !== '/') await openPage(pagePath).catch(() => {});
    nseWarm = Date.now();
    res = await call();
  }
  if (!res.ok) {
    nseWarm = 0;
    throw new Error(`NSE replied ${res.status}`);
  }
  return res.json();
}

/** FII/DII cash-market buy/sell/net (₹ crore) for the latest trading day. */
export async function fetchFiiDii() {
  const data = await nseGet('/api/fiidiiTradeReact', '/reports/fii-dii');
  const rows = Array.isArray(data) ? data : data?.data || [];
  const pick = (re) => rows.find((r) => re.test(String(r.category || '')));
  const fii = pick(/FII|FPI/i);
  const dii = pick(/DII/i);
  const map = (r) => (r ? { buy: num(r.buyValue), sell: num(r.sellValue), net: num(r.netValue), date: r.date } : null);
  if (!fii && !dii) throw new Error('No FII/DII data');
  return { fii: map(fii), dii: map(dii), date: (fii || dii).date };
}

/** All NSE indices: [{ name, last, change, pct, group }] plus NSE's own timestamp. */
export async function fetchNseIndices() {
  const data = await nseGet('/api/allIndices');
  const list = (data?.data || [])
    .map((r) => ({
      name: r.index || r.indexSymbol,
      last: num(r.last),
      change: num(r.variation),
      pct: num(r.percentChange),
      group: r.key || '',
    }))
    .filter((r) => r.name && r.last !== null);
  if (!list.length) throw new Error('No index data');
  return { list, asOf: data?.timestamp || null };
}

const YAHOO = {
  'NIFTY 50': '^NSEI',
  'NIFTY BANK': '^NSEBANK',
  SENSEX: '^BSESN',
  'NIFTY IT': '^CNXIT',
  'NIFTY AUTO': '^CNXAUTO',
  'NIFTY PHARMA': '^CNXPHARMA',
  'NIFTY METAL': '^CNXMETAL',
  'NIFTY ENERGY': '^CNXENERGY',
  'NIFTY FMCG': '^CNXFMCG',
  'NIFTY REALTY': '^CNXREALTY',
  'NIFTY MEDIA': '^CNXMEDIA',
  'NIFTY PSU BANK': '^CNXPSUBANK',
  'NIFTY SMALLCAP 100': '^CNXSC',
  'NIFTY 200': '^CNX200',
  'NIFTY MIDCAP 50': '^NSEMDCP50',
  'NIFTY NEXT 50': '^NSMIDCP',
};

async function yahooQuote(name) {
  const sym = YAHOO[name];
  const res = await withTimeout(
    fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=1d`, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
    })
  );
  if (!res.ok) throw new Error(`Yahoo replied ${res.status}`);
  const meta = (await res.json())?.chart?.result?.[0]?.meta;
  const last = num(meta?.regularMarketPrice);
  const prev = num(meta?.chartPreviousClose ?? meta?.previousClose);
  if (last === null) throw new Error('No quote');
  const change = prev ? last - prev : null;
  return { name, last, change, pct: prev ? (change / prev) * 100 : null, group: 'YAHOO', time: meta?.regularMarketTime };
}

/** Fetch everything; keep whatever succeeds. Returns { data, errors }. */
export async function refreshMarket(previous = null) {
  const errors = [];
  const out = { ...(previous || {}) };

  const [fd, idx, sensex] = await Promise.allSettled([fetchFiiDii(), fetchNseIndices(), yahooQuote('SENSEX')]);

  if (fd.status === 'fulfilled') out.fiiDii = fd.value;
  else errors.push(`FII/DII: ${fd.reason?.message || 'failed'}`);

  if (idx.status === 'fulfilled') {
    out.indices = idx.value.list;
    out.indicesSource = 'NSE';
    out.indicesAsOf = idx.value.asOf;
  } else {
    errors.push(`NSE indices: ${idx.reason?.message || 'failed'}`);
    // Fallback: the main indices from Yahoo Finance
    const names = Object.keys(YAHOO).filter((n) => n !== 'SENSEX');
    const ys = await Promise.allSettled(names.map(yahooQuote));
    const list = ys.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    if (list.length) {
      out.indices = list;
      out.indicesSource = 'Yahoo Finance';
      out.indicesAsOf = null;
    }
  }

  if (sensex.status === 'fulfilled') out.sensex = sensex.value;
  else errors.push(`Sensex: ${sensex.reason?.message || 'failed'}`);

  if (errors.length < 3) out.refreshedAt = Date.now();
  try {
    await Storage.setItem(CACHE_KEY, JSON.stringify(out));
  } catch {}
  return { data: out, errors };
}

export async function loadMarketCache() {
  try {
    const raw = await Storage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** The four headline indices, from whichever source has them. */
export function keyIndices(data) {
  const find = (re) => (data?.indices || []).find((i) => re.test(i.name));
  return [
    { label: 'Nifty 50', q: find(/^NIFTY 50$/i) },
    { label: 'Bank Nifty', q: find(/^NIFTY BANK$/i) },
    { label: 'Sensex', q: data?.sensex || null },
    { label: 'Nifty IT', q: find(/^NIFTY IT$/i) },
  ];
}

// ─── Stocks inside one NSE index (for the index detail screen) ───────────────
const IDX_CACHE = 'retireready.idx.';

// NSE retired /api/equity-stockIndices (now 404). Its website now uses NextApi "marketWatchApi".
// Field names differ between NSE APIs, so rows are read defensively.
const pick = (row, keys) => {
  for (const k of keys) {
    const v = k.includes('.') ? k.split('.').reduce((o, p) => (o ? o[p] : undefined), row) : row?.[k];
    if (v !== undefined && v !== null && v !== '' && v !== '-') return v;
  }
  return undefined;
};
const F = {
  symbol: ['symbol', 'Symbol', 'tradingSymbol', 'trdSymbol', 'sym'],
  name: ['meta.companyName', 'companyName', 'compName', 'company', 'name'],
  last: ['lastPrice', 'ltp', 'LTP', 'lastTradedPrice', 'last', 'closePrice', 'price'],
  change: ['change', 'netChange', 'chng', 'chg', 'priceChange'],
  pct: ['pChange', 'perChange', 'pchange', 'percentChange', 'perChng', 'pChng', 'pctChange'],
  open: ['open', 'openPrice'],
  high: ['dayHigh', 'high', 'highPrice'],
  low: ['dayLow', 'low', 'lowPrice'],
  prevClose: ['previousClose', 'prevClose', 'previousClosePrice', 'pClose'],
  yearHigh: ['yearHigh', 'fiftyTwoWeekHigh', 'high52', 'yHigh', 'wkhi52', 'weekHigh52'],
  yearLow: ['yearLow', 'fiftyTwoWeekLow', 'low52', 'yLow', 'wklo52', 'weekLow52'],
  volume: ['totalTradedVolume', 'volume', 'totTradedVol', 'tradedVolume', 'qty'],
};
// Find the first array of row-like objects anywhere in the response
function findRows(obj, depth = 0) {
  if (!obj || depth > 4) return null;
  if (Array.isArray(obj)) return obj.length && typeof obj[0] === 'object' ? obj : null;
  for (const k of ['data', 'Data', 'rows', 'stocks', 'constituents', 'result']) {
    const r = findRows(obj[k], depth + 1);
    if (r) return r;
  }
  for (const v of Object.values(obj)) {
    const r = findRows(v, depth + 1);
    if (r) return r;
  }
  return null;
}
const SHORT = { 'NIFTY 50': '50', 'NIFTY 500': '500', 'NIFTY 100': '100', 'NIFTY 200': '200' };

/** Constituents of an NSE index: price, change, day range, 52-week range, volume. */
export async function fetchIndexStocks(indexName) {
  const page = `/market-data/live-equity-market?symbol=${encodeURIComponent(indexName)}`;
  const attempts = [
    ...(SHORT[indexName] ? [`/api/NextApi/apiClient/marketWatchApi?functionName=getIndicesData&symbol=${SHORT[indexName]}`] : []),
    `/api/NextApi/apiClient/marketWatchApi?functionName=getIndicesData&symbol=${encodeURIComponent(indexName)}`,
    `/api/equity-stockIndices?index=${encodeURIComponent(indexName)}`, // old endpoint, in case it returns
  ];
  let data = null;
  let lastErr = null;
  let rows = null;
  for (const path of attempts) {
    try {
      data = await nseGet(path, page);
      rows = findRows(data);
      if (rows && rows.length > 1) break;
      lastErr = new Error(`Unexpected format (keys: ${Object.keys(data || {}).slice(0, 6).join(', ') || 'none'})`);
    } catch (e) {
      lastErr = e;
    }
  }
  if (!rows || rows.length < 2) throw lastErr || new Error('No stock data for this index');

  const upper = String(indexName).toUpperCase();
  const isIndexRow = (r) => {
    const sym = String(pick(r, F.symbol) || '').toUpperCase();
    return r.priority === 1 || sym === upper || sym === SHORT[indexName] || sym.startsWith('NIFTY');
  };
  const head = rows.find(isIndexRow);
  const stocks = rows
    .filter((r) => !isIndexRow(r))
    .map((r) => {
      const last = num(pick(r, F.last));
      const prevClose = num(pick(r, F.prevClose));
      let change = num(pick(r, F.change));
      let pct = num(pick(r, F.pct));
      if (change === null && last !== null && prevClose) change = last - prevClose;
      if (pct === null && change !== null && prevClose) pct = (change / prevClose) * 100;
      const symbol = String(pick(r, F.symbol) || '');
      return {
        symbol,
        name: String(pick(r, F.name) || symbol),
        last,
        change,
        pct,
        open: num(pick(r, F.open)),
        high: num(pick(r, F.high)),
        low: num(pick(r, F.low)),
        prevClose,
        yearHigh: num(pick(r, F.yearHigh)),
        yearLow: num(pick(r, F.yearLow)),
        volume: num(pick(r, F.volume)),
      };
    })
    .filter((s) => s.symbol && s.last !== null);
  if (!stocks.length) {
    const sample = Object.keys(rows[0] || {}).slice(0, 10).join(', ');
    throw new Error(`Unexpected row format (fields: ${sample})`);
  }
  const out = {
    index: indexName,
    level: head
      ? { last: num(pick(head, F.last)), change: num(pick(head, F.change)), pct: num(pick(head, F.pct)) }
      : null,
    breadth: data?.advance
      ? { up: num(data.advance.advances) || 0, down: num(data.advance.declines) || 0, flat: num(data.advance.unchanged) || 0 }
      : {
          up: stocks.filter((x) => x.pct > 0).length,
          down: stocks.filter((x) => x.pct < 0).length,
          flat: stocks.filter((x) => !x.pct).length,
        },
    asOf: data?.timestamp || data?.time || null,
    stocks,
    refreshedAt: Date.now(),
  };
  try {
    await Storage.setItem(IDX_CACHE + indexName, JSON.stringify(out));
  } catch {}
  return out;
}

export async function loadIndexCache(indexName) {
  try {
    const raw = await Storage.getItem(IDX_CACHE + indexName);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** NSE index names for the headline tiles (Sensex is BSE → no breakdown). */
export const TILE_TO_NSE = { 'Nifty 50': 'NIFTY 50', 'Bank Nifty': 'NIFTY BANK', 'Nifty IT': 'NIFTY IT', Sensex: null };

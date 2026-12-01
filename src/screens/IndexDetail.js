import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { Card, Chip, C } from '../ui';
import { fetchIndexStocks, loadIndexCache } from '../market';

const fmt = (n, d = 2) =>
  n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const sign = (n) => (n > 0 ? '+' : '');
const color = (n) => (n > 0 ? C.good : n < 0 ? C.bad : C.sub);
const fmtVol = (v) => (v == null ? '—' : v >= 1e7 ? `${(v / 1e7).toFixed(2)} Cr` : v >= 1e5 ? `${(v / 1e5).toFixed(2)} L` : fmt(v, 0));

function when(ts) {
  if (!ts) return 'never';
  const d = new Date(ts);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

// Heatmap colour: deeper green/red for bigger moves (capped at ±3%)
function heat(p) {
  if (p === null || p === undefined) return '#E6ECF7';
  const t = Math.min(1, Math.abs(p) / 3);
  if (p > 0) return `rgba(18,161,90,${0.15 + 0.75 * t})`;
  if (p < 0) return `rgba(217,59,59,${0.15 + 0.75 * t})`;
  return '#E6ECF7';
}

/** Screen for one NSE index: breadth, heatmap, top 5 gainers/losers, and all stocks with search + sort. */
export default function IndexDetail({ indexName, fallbackQuote, onBack, pullCount = 0, onRefreshDone }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('pct'); // pct | price | name | volume
  const [open, setOpen] = useState(null); // symbol with details expanded

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchIndexStocks(indexName));
    } catch (e) {
      setError(e?.message || 'Could not load');
    }
    setLoading(false);
    onRefreshDone && onRefreshDone();
  };

  useEffect(() => {
    let alive = true;
    loadIndexCache(indexName).then((c) => {
      if (alive && c) setData(c);
      refresh();
    });
    return () => {
      alive = false;
    };
  }, [indexName]);

  useEffect(() => {
    if (pullCount > 0) refresh();
  }, [pullCount]);

  const stocks = data?.stocks || [];
  const byPct = useMemo(() => [...stocks].sort((a, b) => (b.pct ?? -1e9) - (a.pct ?? -1e9)), [stocks]);
  const gainers = byPct.filter((s) => s.pct > 0).slice(0, 5);
  const losers = [...byPct].reverse().filter((s) => s.pct < 0).slice(0, 5);
  const level = data?.level || fallbackQuote || null;

  const all = useMemo(() => {
    const t = q.trim().toLowerCase();
    let list = stocks.filter((s) => !t || s.symbol.toLowerCase().includes(t) || s.name.toLowerCase().includes(t));
    const by = {
      pct: (a, b) => (b.pct ?? -1e9) - (a.pct ?? -1e9),
      price: (a, b) => (b.last ?? 0) - (a.last ?? 0),
      name: (a, b) => a.symbol.localeCompare(b.symbol),
      volume: (a, b) => (b.volume ?? 0) - (a.volume ?? 0),
    }[sort];
    return list.sort(by);
  }, [stocks, q, sort]);

  const b = data?.breadth;
  const total = b ? b.up + b.down + b.flat || 1 : 1;

  return (
    <View>
      <Pressable onPress={onBack} hitSlop={10} style={{ marginBottom: 8 }}>
        <Text style={st.back}>← Market</Text>
      </Pressable>

      <Card style={{ backgroundColor: level ? (level.change >= 0 ? C.good : C.bad) : C.primary }}>
        <Text style={st.heroName}>{indexName}</Text>
        <Text style={st.heroLevel}>{fmt(level?.last)}</Text>
        <Text style={st.heroChg}>
          {level?.change != null ? `${sign(level.change)}${fmt(level.change)} (${sign(level.pct)}${fmt(level.pct)}%)` : ' '}
        </Text>
        <Text style={st.heroNote}>
          {loading ? 'Refreshing…' : `Last refreshed ${when(data?.refreshedAt)}`}
          {data?.asOf ? ` · NSE ${data.asOf}` : ''}
        </Text>
      </Card>

      {error && !loading ? (
        <Text style={st.err}>
          Couldn't load the stock list ({error}){data ? '. Showing last saved data' : ''}. Pull down to try again.
        </Text>
      ) : null}
      {loading && !data ? <ActivityIndicator style={{ marginVertical: 20 }} color={C.primary} /> : null}

      {b ? (
        <Card>
          <Text style={st.h}>Market breadth</Text>
          <View style={st.breadthBar}>
            <View style={{ flex: b.up / total, backgroundColor: C.good }} />
            <View style={{ flex: b.flat / total, backgroundColor: '#C9D2E3' }} />
            <View style={{ flex: b.down / total, backgroundColor: C.bad }} />
          </View>
          <View style={st.breadthRow}>
            <Text style={[st.breadthTxt, { color: C.good }]}>▲ {b.up} up</Text>
            {b.flat ? <Text style={st.breadthTxt}>{b.flat} flat</Text> : null}
            <Text style={[st.breadthTxt, { color: C.bad }]}>▼ {b.down} down</Text>
          </View>
          <Text style={st.small}>
            {b.up > b.down * 1.5
              ? 'Broad buying: most stocks are up.'
              : b.down > b.up * 1.5
              ? 'Broad selling: most stocks are down.'
              : 'Mixed day: gainers and losers are close.'}
          </Text>
        </Card>
      ) : null}

      {stocks.length ? (
        <Card>
          <Text style={st.h}>Heatmap</Text>
          <Text style={st.small}>Each box is a stock. Greener = up more, redder = down more. Tap one for details.</Text>
          <View style={st.heatWrap}>
            {byPct.map((s) => (
              <Pressable
                key={s.symbol}
                onPress={() => {
                  setShowAll(true);
                  setQ(s.symbol);
                  setOpen(s.symbol);
                }}
                style={[st.heatBox, { backgroundColor: heat(s.pct) }]}
              >
                <Text style={st.heatSym} numberOfLines={1}>
                  {s.symbol}
                </Text>
                <Text style={st.heatPct}>
                  {sign(s.pct)}
                  {fmt(s.pct, 1)}%
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      {stocks.length ? (
        <View style={st.twoCol}>
          <Card style={st.col}>
            <Text style={[st.h, { color: C.good }]}>🚀 Top gainers</Text>
            {gainers.length ? gainers.map((s) => <Mover key={s.symbol} s={s} />) : <Text style={st.small}>No gainers today.</Text>}
          </Card>
          <Card style={st.col}>
            <Text style={[st.h, { color: C.bad }]}>📉 Top losers</Text>
            {losers.length ? losers.map((s) => <Mover key={s.symbol} s={s} />) : <Text style={st.small}>No losers today.</Text>}
          </Card>
        </View>
      ) : null}

      {stocks.length ? (
        <Card>
          <Pressable onPress={() => setShowAll(!showAll)} style={st.allBtn}>
            <Text style={st.allBtnText}>
              {showAll ? '▾ Hide' : '▸ Show'} all {stocks.length} stocks
            </Text>
          </Pressable>
          {showAll ? (
            <>
              <TextInput
                style={st.search}
                value={q}
                onChangeText={setQ}
                placeholder="Search stock e.g. RELIANCE, HDFC"
                placeholderTextColor="#9AA3B8"
                autoCapitalize="characters"
                autoCorrect={false}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                <Chip label="% change" active={sort === 'pct'} onPress={() => setSort('pct')} />
                <Chip label="Price" active={sort === 'price'} onPress={() => setSort('price')} />
                <Chip label="Volume" active={sort === 'volume'} onPress={() => setSort('volume')} />
                <Chip label="A–Z" active={sort === 'name'} onPress={() => setSort('name')} />
              </View>
              {all.map((s) => (
                <Pressable key={s.symbol} onPress={() => setOpen(open === s.symbol ? null : s.symbol)} style={st.row}>
                  <View style={st.rowTop}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={st.sym}>{s.symbol}</Text>
                      <Text style={st.coName} numberOfLines={1}>
                        {s.name}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={st.price}>₹{fmt(s.last)}</Text>
                      <Text style={[st.pct, { color: color(s.pct) }]}>
                        {sign(s.change)}
                        {fmt(s.change)} ({sign(s.pct)}
                        {fmt(s.pct)}%)
                      </Text>
                    </View>
                  </View>
                  {open === s.symbol ? <StockDetails s={s} /> : null}
                </Pressable>
              ))}
              {!all.length ? <Text style={st.small}>No stock matches "{q}".</Text> : null}
            </>
          ) : null}
          <Text style={[st.small, { marginTop: 8 }]}>Source: NSE (unofficial feed, may be delayed). For reference only, not advice.</Text>
        </Card>
      ) : null}
    </View>
  );
}

function Mover({ s }) {
  return (
    <View style={st.mover}>
      <Text style={st.moverSym} numberOfLines={1}>
        {s.symbol}
      </Text>
      <Text style={st.moverPrice}>₹{fmt(s.last)}</Text>
      <Text style={[st.moverPct, { color: color(s.pct) }]}>
        {sign(s.pct)}
        {fmt(s.pct)}%
      </Text>
    </View>
  );
}

/** Day range + 52-week range bars for one stock. */
function StockDetails({ s }) {
  const pos = (lo, hi, v) => (lo == null || hi == null || hi <= lo || v == null ? 0.5 : Math.min(1, Math.max(0, (v - lo) / (hi - lo))));
  const RangeBar = ({ label, lo, hi }) => (
    <View style={{ marginTop: 8 }}>
      <Text style={st.small}>{label}</Text>
      <View style={st.rangeTrack}>
        <View style={[st.rangeDot, { left: `${pos(lo, hi, s.last) * 100}%` }]} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={st.rangeTxt}>₹{fmt(lo)}</Text>
        <Text style={st.rangeTxt}>₹{fmt(hi)}</Text>
      </View>
    </View>
  );
  const nearHigh = s.yearHigh && s.last >= s.yearHigh * 0.98;
  const nearLow = s.yearLow && s.last <= s.yearLow * 1.02;
  return (
    <View style={st.details}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={st.small}>Open ₹{fmt(s.open)}</Text>
        <Text style={st.small}>Prev close ₹{fmt(s.prevClose)}</Text>
        <Text style={st.small}>Vol {fmtVol(s.volume)}</Text>
      </View>
      <RangeBar label="Today's range" lo={s.low} hi={s.high} />
      <RangeBar label="52-week range" lo={s.yearLow} hi={s.yearHigh} />
      {nearHigh ? <Text style={[st.small, { color: C.good, fontWeight: '700' }]}>Near its 52-week high</Text> : null}
      {nearLow ? <Text style={[st.small, { color: C.bad, fontWeight: '700' }]}>Near its 52-week low</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  back: { color: C.primary, fontWeight: '800', fontSize: 15 },
  heroName: { color: '#fff', fontSize: 15, fontWeight: '700', opacity: 0.95 },
  heroLevel: { color: '#fff', fontSize: 36, fontWeight: '900' },
  heroChg: { color: '#fff', fontSize: 16, fontWeight: '800' },
  heroNote: { color: '#fff', opacity: 0.85, fontSize: 11, marginTop: 8 },
  err: { fontSize: 12, color: C.warn, marginBottom: 10 },
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 6 },
  small: { fontSize: 12, color: C.sub, marginTop: 2 },
  breadthBar: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', marginTop: 4, backgroundColor: C.track },
  breadthRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  breadthTxt: { fontSize: 13, fontWeight: '800', color: C.sub },
  heatWrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, marginHorizontal: -2 },
  heatBox: { width: '23%', margin: '1%', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center' },
  heatSym: { fontSize: 10, fontWeight: '800', color: '#14213D' },
  heatPct: { fontSize: 11, fontWeight: '700', color: '#14213D' },
  twoCol: { flexDirection: 'row', justifyContent: 'space-between' },
  col: { width: '48.5%', padding: 12 },
  mover: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.border },
  moverSym: { fontSize: 13, fontWeight: '800', color: C.text },
  moverPrice: { fontSize: 12, color: C.sub },
  moverPct: { fontSize: 13, fontWeight: '800' },
  allBtn: { paddingVertical: 4 },
  allBtnText: { color: C.primary, fontWeight: '800', fontSize: 15 },
  search: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: C.text,
    marginVertical: 8,
    backgroundColor: '#FAFBFE',
  },
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  rowTop: { flexDirection: 'row', alignItems: 'center' },
  sym: { fontSize: 14, fontWeight: '800', color: C.text },
  coName: { fontSize: 11, color: C.sub },
  price: { fontSize: 14, fontWeight: '800', color: C.text },
  pct: { fontSize: 12, fontWeight: '700' },
  details: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: '#F5F8FD' },
  rangeTrack: { height: 6, borderRadius: 3, backgroundColor: C.track, marginTop: 4, justifyContent: 'center' },
  rangeDot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, marginLeft: -6, backgroundColor: C.primary, borderWidth: 2, borderColor: '#fff' },
  rangeTxt: { fontSize: 10, color: C.sub, marginTop: 2 },
});

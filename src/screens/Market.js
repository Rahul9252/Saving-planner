import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, ActivityIndicator, Pressable, Alert, StyleSheet } from 'react-native';
import { Card, C } from '../ui';
import { refreshMarket, loadMarketCache, keyIndices, TILE_TO_NSE } from '../market';
import IndexDetail from './IndexDetail';

const fmt = (n, d = 2) =>
  n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const sign = (n) => (n > 0 ? '+' : '');
const color = (n) => (n > 0 ? C.good : n < 0 ? C.bad : C.sub);

function timeAgo(ts) {
  if (!ts) return 'never';
  const d = new Date(ts);
  const hh = d.getHours() % 12 || 12;
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ap = d.getHours() < 12 ? 'AM' : 'PM';
  const today = new Date().toDateString() === d.toDateString();
  return `${today ? 'Today' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${hh}:${mm} ${ap}`;
}

/** Market tab: refreshes when opened and on pull-down (pullCount changes). */
export default function Market({ pullCount = 0, onRefreshDone, onScrollTop }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState([]);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null); // { name, quote } of the index being viewed

  const refresh = async (prev) => {
    setLoading(true);
    const res = await refreshMarket(prev);
    setData(res.data);
    setErrors(res.errors);
    setLoading(false);
    onRefreshDone && onRefreshDone();
  };

  // On open: show saved data immediately, then fetch fresh data
  useEffect(() => {
    let alive = true;
    loadMarketCache().then((cache) => {
      if (!alive) return;
      if (cache) setData(cache);
      refresh(cache);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Pull-to-refresh (the index screen handles its own refresh when open)
  useEffect(() => {
    if (pullCount > 0 && !selected) refresh(data);
  }, [pullCount]);

  const openIndex = (name, quote) => {
    if (!name) {
      Alert.alert('Not available', "Stock breakdown isn't available for BSE indices like Sensex. Try Nifty 50 or any NSE index.");
      return;
    }
    setSelected({ name, quote });
    onScrollTop && onScrollTop();
  };

  if (selected) {
    return (
      <IndexDetail
        indexName={selected.name}
        fallbackQuote={selected.quote}
        pullCount={pullCount}
        onRefreshDone={onRefreshDone}
        onBack={() => {
          setSelected(null);
          onScrollTop && onScrollTop();
        }}
      />
    );
  }

  const fd = data?.fiiDii;
  const list = (data?.indices || []).filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <View>
      <View style={st.topRow}>
        <Text style={st.title}>Market</Text>
        <Text style={st.refreshed}>
          {loading ? 'Refreshing…' : `Last refreshed: ${timeAgo(data?.refreshedAt)}`}
        </Text>
      </View>
      {loading && !data ? <ActivityIndicator style={{ marginVertical: 20 }} color={C.primary} /> : null}
      {errors.length && !loading ? (
        <Text style={st.err}>
          Some data couldn't be loaded{data?.refreshedAt ? '. Showing the last saved data' : ''}. Pull down to try again.
        </Text>
      ) : null}

      <Card>
        <Text style={st.h}>FII / DII activity</Text>
        <Text style={st.small}>{fd?.date ? `Cash market · ${fd.date} · ₹ crore` : 'Cash market · ₹ crore'}</Text>
        <View style={st.tableHead}>
          <Text style={[st.th, { flex: 1.2, textAlign: 'left' }]}> </Text>
          <Text style={st.th}>Buy</Text>
          <Text style={st.th}>Sell</Text>
          <Text style={st.th}>Net</Text>
        </View>
        {[
          ['FII / FPI', fd?.fii],
          ['DII', fd?.dii],
        ].map(([label, r]) => (
          <View key={label} style={st.tr}>
            <Text style={[st.td, { flex: 1.2, textAlign: 'left', fontWeight: '800' }]}>{label}</Text>
            <Text style={st.td}>{fmt(r?.buy)}</Text>
            <Text style={st.td}>{fmt(r?.sell)}</Text>
            <Text style={[st.td, { color: color(r?.net), fontWeight: '800' }]}>
              {r?.net !== null && r?.net !== undefined ? sign(r.net) : ''}
              {fmt(r?.net)}
            </Text>
          </View>
        ))}
        <Text style={st.small}>Published by NSE after market close (usually in the evening).</Text>
      </Card>

      <View style={st.tiles}>
        {keyIndices(data).map(({ label, q: x }) => (
          <Pressable key={label} style={st.tile} onPress={() => openIndex(TILE_TO_NSE[label], x)}>
            <Text style={st.tileLabel}>{label}</Text>
            <Text style={st.tileValue}>{fmt(x?.last)}</Text>
            <Text style={[st.tileChg, { color: color(x?.change) }]}>
              {x?.change !== null && x?.change !== undefined
                ? `${sign(x.change)}${fmt(x.change)} (${sign(x.pct)}${fmt(x.pct)}%)`
                : '—'}
            </Text>
            {TILE_TO_NSE[label] ? <Text style={st.tap}>Tap for stocks ›</Text> : null}
          </Pressable>
        ))}
      </View>

      <Card>
        <Text style={st.h}>All indices</Text>
        <TextInput
          style={st.search}
          value={q}
          onChangeText={setQ}
          placeholder="Search e.g. pharma, midcap, PSU"
          placeholderTextColor="#9AA3B8"
          autoCorrect={false}
        />
        <Text style={st.small}>Tap an index to see its top gainers, losers and all stocks.</Text>
        {list.map((i) => (
          <Pressable key={i.name} style={st.row} onPress={() => openIndex(i.name, i)}>
            <Text style={st.rowName} numberOfLines={1}>
              {i.name}
            </Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={st.rowLast}>{fmt(i.last)}</Text>
              <Text style={[st.rowPct, { color: color(i.pct) }]}>
                {i.pct !== null && i.pct !== undefined ? `${sign(i.pct)}${fmt(i.pct)}%` : '—'}
              </Text>
            </View>
            <Text style={st.chev}>›</Text>
          </Pressable>
        ))}
        {data?.indices && !list.length ? <Text style={st.small}>No index matches "{q}".</Text> : null}
        <Text style={[st.small, { marginTop: 10 }]}>
          Source: {data?.indicesSource || '—'}
          {data?.indicesAsOf ? ` · as of ${data.indicesAsOf}` : ''}. Sensex from Yahoo Finance. Unofficial feeds for
          personal reference; may be delayed. Not investment advice.
        </Text>
      </Card>
    </View>
  );
}

const st = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 24, fontWeight: '900', color: C.text },
  refreshed: { fontSize: 11, color: C.sub },
  err: { fontSize: 12, color: C.warn, marginBottom: 10 },
  h: { fontSize: 16, fontWeight: '800', color: C.text },
  small: { fontSize: 12, color: C.sub, marginTop: 4 },
  tableHead: { flexDirection: 'row', marginTop: 10, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.border },
  th: { flex: 1, fontSize: 12, color: C.sub, fontWeight: '700', textAlign: 'right' },
  tr: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  td: { flex: 1, fontSize: 13, color: C.text, textAlign: 'right' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 6 },
  tile: { width: '48.5%', backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10 },
  tileLabel: { fontSize: 13, color: C.sub, fontWeight: '700' },
  tileValue: { fontSize: 20, fontWeight: '900', color: C.text, marginTop: 2 },
  tileChg: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  search: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: C.text,
    marginTop: 10,
    marginBottom: 6,
    backgroundColor: '#FAFBFE',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.border },
  rowName: { fontSize: 14, color: C.text, fontWeight: '600', flex: 1, paddingRight: 10 },
  rowLast: { fontSize: 14, color: C.text, fontWeight: '700' },
  rowPct: { fontSize: 12, fontWeight: '700' },
  tap: { fontSize: 11, color: C.primary, fontWeight: '700', marginTop: 6 },
  chev: { fontSize: 20, color: C.sub, marginLeft: 8 },
});

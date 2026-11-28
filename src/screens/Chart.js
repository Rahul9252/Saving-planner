import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline, Line, Text as SvgText } from 'react-native-svg';
import { C } from '../ui';
import { formatShort } from '../format';

const SERIES = [
  { key: 'A', label: 'A: Current only', color: '#9AA3B8' },
  { key: 'B', label: 'B: + Auto-investments', color: '#1B6EF3' },
  { key: 'C', label: 'C: + Suggested extra', color: '#12A15A' },
  { key: 'need', label: 'Money needed to retire', color: '#D93B3B', dashed: true },
];

/** Year-by-year growth chart. data: [{ age, A, B, C, need }] (already in the units to display). */
export default function GrowthChart({ data, targetAge }) {
  const [w, setW] = useState(0);
  const H = 220;
  const padL = 52;
  const padR = 10;
  const padT = 10;
  const padB = 24;
  if (!data || data.length < 2) return null;

  const maxY = Math.max(...data.map((d) => Math.max(d.A, d.B, d.C, d.need))) * 1.05 || 1;
  const minAge = data[0].age;
  const maxAge = data[data.length - 1].age;
  const x = (age) => padL + ((age - minAge) / (maxAge - minAge || 1)) * (w - padL - padR);
  const y = (v) => padT + (1 - Math.max(0, v) / maxY) * (H - padT - padB);
  const pts = (key) => data.map((d) => `${x(d.age).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
  const ticks = [0, 0.5, 1].map((f) => f * maxY);

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg width={w} height={H}>
          {ticks.map((t) => (
            <React.Fragment key={t}>
              <Line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} stroke={C.border} strokeWidth={1} />
              <SvgText x={padL - 6} y={y(t) + 4} fontSize={10} fill={C.sub} textAnchor="end">
                {formatShort(t).replace('₹', '')}
              </SvgText>
            </React.Fragment>
          ))}
          {targetAge > minAge && targetAge < maxAge ? (
            <>
              <Line x1={x(targetAge)} x2={x(targetAge)} y1={padT} y2={H - padB} stroke={C.sub} strokeDasharray="3,4" strokeWidth={1} />
              <SvgText x={x(targetAge)} y={padT + 10} fontSize={10} fill={C.sub} textAnchor="middle">
                target
              </SvgText>
            </>
          ) : null}
          {SERIES.map((s) => (
            <Polyline
              key={s.key}
              points={pts(s.key)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.key === 'B' ? 3 : 2}
              strokeDasharray={s.dashed ? '6,5' : undefined}
              strokeLinejoin="round"
            />
          ))}
          {[minAge, Math.round((minAge + maxAge) / 2), maxAge].map((a) => (
            <SvgText key={a} x={x(a)} y={H - 6} fontSize={10} fill={C.sub} textAnchor="middle">
              {Math.round(a)}
            </SvgText>
          ))}
        </Svg>
      ) : (
        <View style={{ height: H }} />
      )}
      <Text style={st.axis}>Age →</Text>
      <View style={st.legend}>
        {SERIES.map((s) => (
          <View key={s.key} style={st.legendItem}>
            <View style={[st.swatch, { backgroundColor: s.color }]} />
            <Text style={st.legendText}>{s.label}</Text>
          </View>
        ))}
      </View>
      <Text style={st.note}>Where a line crosses the red dashed line, that's when you can retire in that scenario.</Text>
    </View>
  );
}

const st = StyleSheet.create({
  axis: { fontSize: 11, color: C.sub, textAlign: 'right' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: 14, marginBottom: 6 },
  swatch: { width: 12, height: 4, borderRadius: 2, marginRight: 6 },
  legendText: { fontSize: 12, color: C.text },
  note: { fontSize: 12, color: C.sub, marginTop: 4 },
});

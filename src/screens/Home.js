import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Card, Button, ProgressBar, Row, C } from '../ui';
import { formatINR, formatShort, formatYears } from '../format';
import { QUOTES, pick } from '../quotes';

export default function Home({ plan, profile, onLog }) {
  const target = Number(profile.retireAge);
  const reachable = plan.goalAge !== null;
  const diff = plan.goalDiffYears;
  const onTrack = reachable && diff <= 0.0001;

  let heroColor = C.good;
  let diffText = '';
  if (!reachable) {
    heroColor = C.bad;
    diffText = `Not reachable before age ${profile.planTillAge} at your current pace`;
  } else if (Math.abs(diff) < 1 / 12) {
    diffText = `Right on your target age of ${target} 🎯`;
  } else if (diff > 0) {
    heroColor = diff > 5 ? C.bad : C.warn;
    diffText = `${formatYears(diff)} later than your target of ${target}`;
  } else {
    diffText = `${formatYears(diff)} earlier than your target of ${target} 🎉`;
  }

  const today = new Date();
  const seed = today.getFullYear() * 400 + today.getMonth() * 32 + today.getDate();

  return (
    <View>
      <Card style={{ backgroundColor: heroColor }}>
        <Text style={st.heroSmall}>You can retire at</Text>
        <Text style={st.heroBig}>{reachable ? `Age ${plan.goalAge.toFixed(1)}` : '—'}</Text>
        <Text style={st.heroSub}>{diffText}</Text>
        {reachable && plan.goalAge > plan.age + 0.01 ? (
          <Text style={st.heroSub}>That's {formatYears(plan.goalAge - plan.age)} from today.</Text>
        ) : null}
        <Text style={st.heroNote}>
          Based on your current investments
          {plan.monthlyPace > 0 ? ` + ${formatShort(plan.monthlyPace)}/month you logged in the last 30 days` : ''}.
        </Text>
      </Card>

      <Card>
        <Text style={st.h}>Today's target</Text>
        {plan.sip <= 0 ? (
          <Text style={st.big}>You're fully funded 🎉</Text>
        ) : (
          <>
            <Text style={[st.big, { color: plan.remainingToday <= 0 ? C.good : C.text }]}>
              {plan.remainingToday <= 0 ? 'Done for today ✅' : formatINR(plan.remainingToday)}
            </Text>
            <Text style={st.small}>
              Daily target {formatINR(plan.dailyTarget)} · invested today {formatINR(plan.loggedToday)}
            </Text>
            <View style={{ marginTop: 12 }}>
              <ProgressBar value={plan.sip ? plan.loggedThisMonth / plan.sip : 1} color={C.good} />
              <Text style={st.small}>
                This month: {formatINR(plan.loggedThisMonth)} of {formatINR(plan.sip)}
              </Text>
            </View>
          </>
        )}
        <Text style={st.quote}>{pick(QUOTES, seed)}</Text>
        <Button title="+ Log today's investment" onPress={onLog} />
      </Card>

      <Card>
        <Text style={st.h}>Your retirement goal</Text>
        <Row label={`Corpus needed at ${target}`} value={formatShort(plan.corpus)} strong />
        <Row label="Your investments will grow to" value={formatShort(plan.projected)} />
        <Row label="Gap" value={formatShort(plan.gap)} />
        <View style={{ marginTop: 8 }}>
          <ProgressBar value={plan.progress} color={onTrack ? C.good : C.primary} />
          <Text style={st.small}>{Math.round(plan.progress * 100)}% covered by what you have today</Text>
        </View>
      </Card>

      {plan.gap > 0 ? (
        <Card>
          <Text style={st.h}>To close the gap, invest either:</Text>
          <View style={st.optRow}>
            <View style={st.opt}>
              <Text style={st.optLabel}>One-time today</Text>
              <Text style={st.optValue}>{formatShort(plan.lumpSum)}</Text>
            </View>
            <Text style={st.or}>or</Text>
            <View style={st.opt}>
              <Text style={st.optLabel}>Every month (SIP)</Text>
              <Text style={st.optValue}>{formatShort(plan.sip)}</Text>
            </View>
          </View>
          <Text style={st.small}>At {profile.expectedReturn}% return until age {target}.</Text>
        </Card>
      ) : null}

      <Card>
        <Text style={st.h}>How we worked it out</Text>
        <Row label="Monthly expense today" value={formatINR(profile.monthlyExpense)} />
        <Row label={`Same lifestyle at ${target} (with ${profile.inflation}% inflation)`} value={`${formatShort(plan.monthlyExpenseAtRetirement)}/mo`} />
        <Row label="Years until retirement" value={formatYears(plan.yearsToRetire)} />
        <Row label="Money must last" value={`${plan.retirementYears} yrs (till ${profile.planTillAge})`} />
        <Text style={[st.small, { marginTop: 8 }]}>
          Estimates only, not financial advice. Real returns and inflation will vary.
        </Text>
      </Card>
    </View>
  );
}

const st = StyleSheet.create({
  heroSmall: { color: '#fff', opacity: 0.9, fontSize: 15, fontWeight: '600' },
  heroBig: { color: '#fff', fontSize: 44, fontWeight: '900', marginVertical: 2 },
  heroSub: { color: '#fff', fontSize: 16, fontWeight: '700' },
  heroNote: { color: '#fff', opacity: 0.85, fontSize: 12, marginTop: 10 },
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 8 },
  big: { fontSize: 32, fontWeight: '900', color: C.text },
  small: { fontSize: 13, color: C.sub, marginTop: 6 },
  quote: { fontSize: 14, color: C.primary, fontStyle: 'italic', marginTop: 14, marginBottom: 4 },
  optRow: { flexDirection: 'row', alignItems: 'center' },
  opt: { flex: 1, backgroundColor: '#F0F5FF', borderRadius: 14, padding: 12 },
  optLabel: { fontSize: 12, color: C.sub, fontWeight: '600' },
  optValue: { fontSize: 22, fontWeight: '900', color: C.primary, marginTop: 4 },
  or: { marginHorizontal: 10, color: C.sub, fontWeight: '700' },
});

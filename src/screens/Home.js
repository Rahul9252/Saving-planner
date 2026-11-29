import React from 'react';
import { View, Text, Switch, Pressable, StyleSheet } from 'react-native';
import { Card, Button, ProgressBar, Row, C } from '../ui';
import { formatINR, formatShort, formatYears } from '../format';
import { toTodaysMoney, goalPlan } from '../calc';
import { QUOTES, pick } from '../quotes';
import GrowthChart from './Chart';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Home({
  plan,
  profile,
  settings,
  streak,
  summary,
  goalsExtra,
  onLog,
  onToggleTodaysMoney,
  chartUnlocked,
  onUnlockChart,
  whatIf,
  goals = [],
  entries = [],
  onInvestGoal,
  calcAt,
  onRecalculate,
  unsaved = {},
  onSaveUnsaved,
  onDiscardUnsaved,
}) {
  const [recalcing, setRecalcing] = React.useState(false);
  const calcTime = calcAt
    ? new Date(calcAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    : '—';
  const target = Number(profile.retireAge);
  const tm = !!settings.todaysMoney;
  // Future amounts → today's money when the switch is on
  const money = (v, years = plan.yearsToRetire) => formatShort(tm ? toTodaysMoney(v, years, profile.inflation) : v);
  // Both values: future rupees + today's money, e.g. "₹3.45 Cr (₹93 L today)"
  const both = (v, years = plan.yearsToRetire) =>
    `${formatShort(v)} (${formatShort(toTodaysMoney(v, years, profile.inflation))} today)`;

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
  const showSummary = today.getDate() <= 7 && summary && (summary.invested > 0 || summary.monthsCloser);
  const lastMonthName = summary ? MONTHS[Number(summary.month.slice(5, 7)) - 1] : '';

  const chartData = tm
    ? plan.chart.map((d, k) => ({
        age: d.age,
        A: toTodaysMoney(d.A, k, profile.inflation),
        B: toTodaysMoney(d.B, k, profile.inflation),
        C: toTodaysMoney(d.C, k, profile.inflation),
        need: toTodaysMoney(d.need, k, profile.inflation),
      }))
    : plan.chart;

  return (
    <View>
      {unsaved.invest || unsaved.profile ? (
        <Card style={{ backgroundColor: '#FFF6E5', borderWidth: 1, borderColor: C.warn }}>
          <Text style={[st.h, { marginBottom: 4 }]}>⚠️ Unsaved changes</Text>
          <Text style={st.body}>
            You changed{' '}
            {[unsaved.invest && 'balances / growth rates on the Invest tab', unsaved.profile && 'your plan in Settings']
              .filter(Boolean)
              .join(' and ')}{' '}
            but didn't save. The numbers below don't include those changes yet.
          </Text>
          <Button title="Save now & recalculate" onPress={onSaveUnsaved} />
          <Button title="Discard changes" variant="outline" onPress={onDiscardUnsaved} />
        </Card>
      ) : null}

      <View style={st.recalcRow}>
        <Text style={st.calcAt}>{recalcing ? 'Recalculating…' : `Last calculated: ${calcTime}`}</Text>
        <Pressable
          style={st.recalcBtn}
          onPress={async () => {
            setRecalcing(true);
            await onRecalculate();
            setTimeout(() => setRecalcing(false), 400);
          }}
        >
          <Text style={st.recalcText}>↻ Recalculate</Text>
        </Pressable>
      </View>

      <Card style={{ backgroundColor: heroColor }}>
        <Text style={st.heroSmall}>You can retire at</Text>
        <Text style={st.heroBig}>{reachable ? `Age ${plan.goalAge.toFixed(1)}` : '—'}</Text>
        <Text style={st.heroSub}>{diffText}</Text>
        {reachable && plan.goalAge > plan.age + 0.01 ? (
          <Text style={st.heroSub}>That's {formatYears(plan.goalAge - plan.age)} from today.</Text>
        ) : null}
        <Text style={st.heroNote}>
          Based on your current investments
          {plan.recurringMonthly > 0 ? ` + ${formatShort(plan.recurringMonthly)}/month auto-investments until their end dates` : ''}.
        </Text>
      </Card>

      <View style={st.tmRow}>
        <Text style={st.tmLabel}>Show amounts in today's money</Text>
        <Switch value={tm} onValueChange={onToggleTodaysMoney} />
      </View>

      {showSummary ? (
        <Card style={{ borderWidth: 2, borderColor: C.good }}>
          <Text style={st.h}>📅 {lastMonthName} summary</Text>
          <Text style={st.body}>
            You invested <Text style={{ fontWeight: '800' }}>{formatINR(summary.invested)}</Text> in total.
          </Text>
          {summary.monthsCloser ? (
            <Text style={st.body}>
              {summary.monthsCloser > 0
                ? `Your retirement moved ${summary.monthsCloser} month${summary.monthsCloser > 1 ? 's' : ''} closer 🎉`
                : `Your retirement moved ${-summary.monthsCloser} month${summary.monthsCloser < -1 ? 's' : ''} further away. Let's catch up this month 💪`}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[st.h, { flex: 1 }]}>This month's extra target</Text>
          {streak > 0 ? <Text style={st.streak}>🔥 {streak}-month streak</Text> : null}
        </View>
        {plan.sip <= 0 ? (
          <Text style={st.big}>You're fully funded 🎉</Text>
        ) : (
          <>
            <Text style={[st.big, { color: plan.remainingThisMonth <= 0 ? C.good : C.text }]}>
              {plan.remainingThisMonth <= 0 ? 'Done this month ✅' : formatINR(plan.remainingThisMonth)}
            </Text>
            <Text style={st.small}>
              {plan.remainingThisMonth > 0 ? 'left to invest this month · ' : ''}target {formatINR(plan.sip)} on top of your
              auto-investments
            </Text>
            <View style={{ marginTop: 12 }}>
              <ProgressBar value={plan.sip ? plan.loggedThisMonth / plan.sip : 1} color={C.good} />
              <Text style={st.small}>
                Invested extra this month: {formatINR(plan.loggedThisMonth)} of {formatINR(plan.sip)}
              </Text>
              {plan.loggedThisMonth > 0 ? (
                <Text style={st.effect}>
                  {plan.aboveTarget > 0 ? `${formatINR(plan.aboveTarget)} more than your target 🎉 ` : ''}
                  {plan.daysCloser > 0
                    ? `Your ${formatINR(plan.loggedThisMonth)} this month brought retirement about ${plan.daysCloser} day${plan.daysCloser > 1 ? 's' : ''} closer.`
                    : `Your ${formatINR(plan.loggedThisMonth)} this month is working for your retirement.`}
                </Text>
              ) : null}
            </View>
          </>
        )}
        <Text style={st.quote}>{pick(QUOTES, seed)}</Text>
        <Button title="+ Log an extra investment" onPress={onLog} />
      </Card>

      <Card>
        <Text style={st.h}>Three ways to look at it</Text>
        <Scenario
          letter="A"
          title="Current investments only"
          sub="Nothing new added, today's balances keep growing"
          s={plan.scenarios.A}
          target={target}
          value={money(plan.scenarios.A.value)}
        />
        <Scenario
          letter="B"
          title="+ Auto-investments"
          sub={
            plan.recurringMonthly > 0
              ? `${formatShort(plan.recurringMonthly)}/mo PF, NPS, SIP until their end dates`
              : 'Add PF / NPS / SIP on the Invest tab'
          }
          s={plan.scenarios.B}
          target={target}
          value={money(plan.scenarios.B.value)}
          highlight
        />
        <Scenario
          letter="C"
          title={`+ Suggested extra ${plan.sip > 0 ? formatShort(plan.sip) + '/mo' : ''}`}
          sub={plan.sip > 0 ? `or ${formatShort(plan.lumpSum)} one-time today` : 'No extra needed. You are on track 🎉'}
          s={plan.scenarios.C}
          target={target}
          value={money(plan.scenarios.C.value)}
        />
        {plan.endingEarly.length ? (
          <Text style={st.small}>
            Stopping early: {plan.endingEarly.map((e) => `${e.bucket.toUpperCase()} at ${e.label}`).join(', ')}
          </Text>
        ) : null}
      </Card>

      <Card>
        <Text style={st.h}>Growth chart</Text>
        {chartUnlocked ? (
          <GrowthChart data={chartData} targetAge={target} />
        ) : (
          <View>
            <Text style={st.small}>
              See your money grow year by year in each scenario, and exactly when it crosses what you need.
            </Text>
            <Button title="▶ Watch a short ad to unlock (24 hours)" onPress={onUnlockChart} />
          </View>
        )}
      </Card>

      <Card>
        <Text style={st.h}>Your retirement goal</Text>
        <Row label={`Money needed at ${target}`} value={both(plan.corpus)} strong />
        {plan.incomeSaves > 0 ? <Row label="Saved by pension / rent income" value={`− ${both(plan.incomeSaves)}`} /> : null}
        <Row label="Your investments + auto-investments grow to" value={both(plan.projected)} />
        <Row label="Gap" value={both(plan.gap)} />
        <View style={{ marginTop: 8 }}>
          <ProgressBar value={plan.progress} color={onTrack ? C.good : C.primary} />
          <Text style={st.small}>{Math.round(plan.progress * 100)}% covered</Text>
        </View>
        <Text style={st.small}>"Today" = the same amount in today's rupees, after {profile.inflation}% inflation a year.</Text>
      </Card>

      {goals.length ? <Text style={st.section}>Your goals</Text> : null}
      {goals.map((g) => (
        <GoalSection key={g.id} goal={g} profile={profile} entries={entries} onInvest={() => onInvestGoal(g.id)} />
      ))}

      {whatIf ? (
        <Card>
          <Text style={st.h}>What if things go worse?</Text>
          <Text style={st.small}>Your plan depends on returns and inflation. Here's how the extra you need changes:</Text>
          <WhatIfRow label="Your plan (as entered)" extra={plan.sip} age={plan.goalAge} />
          <WhatIfRow label="All returns 2% lower" extra={whatIf.lowReturn.sip} age={whatIf.lowReturn.goalAge} />
          <WhatIfRow label="Inflation 1% higher" extra={whatIf.highInflation.sip} age={whatIf.highInflation.goalAge} />
          <Text style={st.small}>Investing a bit more than your target is a cushion against these.</Text>
        </Card>
      ) : null}

      <Card>
        <Text style={st.h}>Your assumptions</Text>
        <Row label="Return on MF / expected return" value={`${profile.expectedReturn}%`} />
        <Row label="PF growth" value={`${profile.rates.pf || 8.25}%`} />
        <Row label="NPS growth" value={`${profile.rates.nps || 10}%`} />
        <Row label="FD / RD growth" value={`${profile.rates.fd || 7}%`} />
        <Row label="Inflation" value={`${profile.inflation}%`} />
        <Row label="Return after retirement" value={`${profile.postReturn}%`} />
        <Row label="Money must last till age" value={`${profile.planTillAge}`} />
        <Text style={st.small}>Change these in Settings (plan) and the Invest tab (growth rates).</Text>
      </Card>

      <Card>
        <Text style={st.h}>How we worked it out</Text>
        <Row label="Monthly expense today" value={formatINR(profile.monthlyExpense)} />
        <Row
          label={`Same lifestyle at ${target} (with ${profile.inflation}% inflation)`}
          value={`${formatShort(plan.monthlyExpenseAtRetirement)}/mo (${formatINR(profile.monthlyExpense)} today)`}
        />
        <Row label="Years until retirement" value={formatYears(plan.yearsToRetire)} />
        <Row label="Money must last" value={`${plan.retirementYears} yrs (till ${profile.planTillAge})`} />
        <Text style={[st.small, { marginTop: 8 }]}>Estimates only, not financial advice. Real returns and inflation will vary.</Text>
      </Card>
    </View>
  );
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthYear = (d) => `${MON[d.getMonth()]} ${d.getFullYear()}`;

/** Home-screen section for one goal: when you'll reach it, this month's progress, cost vs what you'll have. */
function GoalSection({ goal, profile, entries, onInvest }) {
  const gp = goalPlan(goal, profile, new Date(), entries);
  const due = (() => {
    const m = String(goal.date || '').match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
  })();
  const both = (v) => `${formatShort(v)} (${formatShort(toTodaysMoney(v, gp.years, profile.inflation))} today)`;

  let color = C.good;
  let line = '';
  if (gp.reachYears === null) {
    color = C.bad;
    line = 'Not reachable at the current pace';
  } else if (Math.abs(gp.diffYears) < 1 / 12) {
    line = 'Right on time 🎯';
  } else if (gp.diffYears > 0) {
    color = gp.diffYears > 3 ? C.bad : C.warn;
    line = `${formatYears(gp.diffYears)} later than needed`;
  } else {
    line = `${formatYears(gp.diffYears)} earlier than needed 🎉`;
  }
  const monthDone = gp.monthTarget > 0 && gp.thisMonth >= gp.monthTarget;

  return (
    <Card>
      <Text style={st.h}>
        🎯 {goal.name}
        <Text style={st.small}>{due ? `  ·  needed by ${monthYear(due)}` : ''}</Text>
      </Text>

      <View style={[st.goalHero, { backgroundColor: color }]}>
        <Text style={st.goalHeroSmall}>You'll reach it by</Text>
        <Text style={st.goalHeroBig}>{gp.reachDate ? monthYear(gp.reachDate) : '—'}</Text>
        <Text style={st.goalHeroSub}>{line}</Text>
        {gp.reachYears !== null && gp.reachYears > 0 ? (
          <Text style={st.goalHeroNote}>That's {formatYears(gp.reachYears)} from today, at {formatINR(goal.monthly || 0)}/month.</Text>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
        <Text style={[st.body, { flex: 1, fontWeight: '800', marginTop: 0 }]}>This month</Text>
        {monthDone ? <Text style={{ color: C.good, fontWeight: '800' }}>Done ✅</Text> : null}
      </View>
      {gp.monthTarget > 0 ? (
        <>
          <Text style={st.small}>
            Put in {formatINR(gp.thisMonth)} of {formatINR(gp.monthTarget)}
            {!monthDone ? ` · ${formatINR(gp.monthTarget - gp.thisMonth)} left` : ''}
          </Text>
          <View style={{ marginTop: 6 }}>
            <ProgressBar value={gp.thisMonth / gp.monthTarget} color={C.good} />
          </View>
        </>
      ) : (
        <Text style={st.small}>No monthly amount needed. You're covered 🎉</Text>
      )}
      {gp.thisMonth > 0 && gp.daysCloser > 0 ? (
        <Text style={st.effect}>
          Your {formatINR(gp.thisMonth)} this month brought it about {gp.daysCloser} day{gp.daysCloser > 1 ? 's' : ''} closer.
        </Text>
      ) : null}

      <View style={{ marginTop: 10 }}>
        <ProgressBar value={gp.progress} color={gp.onTrack ? C.good : C.primary} />
        <Text style={st.small}>{Math.round(gp.progress * 100)}% of the cost covered by what you'll have</Text>
      </View>
      <Row label="Cost then" value={both(gp.futureCost)} strong />
      <Row label="You'll have by then" value={both(gp.projected)} />
      {!gp.onTrack ? (
        <Text style={[st.small, { color: C.warn, fontWeight: '700' }]}>
          To be on time: add {formatINR(gp.requiredExtra)}/month more
          {goal.monthly ? ` (total ${formatINR(gp.requiredExtra + Number(goal.monthly))}/month)` : ''}
        </Text>
      ) : null}
      <Button title={`+ Add money to ${goal.name}`} variant="outline" onPress={onInvest} />
    </Card>
  );
}

function WhatIfRow({ label, extra, age }) {
  return (
    <View style={st.wiRow}>
      <Text style={st.wiLabel}>{label}</Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={st.wiValue}>{extra > 0 ? `+${formatINR(extra)}/mo` : 'No extra needed'}</Text>
        <Text style={st.small}>{age === null ? 'not before plan-till age' : `retire at ${age.toFixed(1)} without extra`}</Text>
      </View>
    </View>
  );
}

function Scenario({ letter, title, sub, s, target, highlight, value }) {
  const reach = s.goalAge === null ? 'Not before plan-till age' : `Retire at ${s.goalAge.toFixed(1)}`;
  const diff = s.goalAge === null ? null : s.goalAge - target;
  const color = s.goalAge === null ? C.bad : diff <= 0.09 ? C.good : diff > 5 ? C.bad : C.warn;
  return (
    <View style={[st.scn, highlight && { backgroundColor: '#F0F5FF' }]}>
      <Text style={st.scnLetter}>{letter}</Text>
      <View style={{ flex: 1 }}>
        <Text style={st.scnTitle}>{title}</Text>
        <Text style={st.small}>{sub}</Text>
        <Text style={st.small}>
          Value at {target}: {value}
        </Text>
      </View>
      <Text style={[st.scnAge, { color }]}>{reach}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  heroSmall: { color: '#fff', opacity: 0.9, fontSize: 15, fontWeight: '600' },
  heroBig: { color: '#fff', fontSize: 44, fontWeight: '900', marginVertical: 2 },
  heroSub: { color: '#fff', fontSize: 16, fontWeight: '700' },
  heroNote: { color: '#fff', opacity: 0.85, fontSize: 12, marginTop: 10 },
  tmRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, marginBottom: 12 },
  tmLabel: { fontSize: 14, color: C.text, fontWeight: '600' },
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 8 },
  body: { fontSize: 15, color: C.text, marginTop: 4 },
  big: { fontSize: 32, fontWeight: '900', color: C.text },
  small: { fontSize: 13, color: C.sub, marginTop: 6 },
  streak: { fontSize: 13, fontWeight: '800', color: C.warn, marginBottom: 8 },
  effect: { fontSize: 13, color: C.good, fontWeight: '700', marginTop: 8 },
  recalcRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 4 },
  calcAt: { fontSize: 12, color: C.sub },
  recalcBtn: { borderWidth: 1.5, borderColor: C.primary, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6 },
  recalcText: { color: C.primary, fontWeight: '800', fontSize: 13 },
  section: { fontSize: 20, fontWeight: '900', color: C.text, marginTop: 6, marginBottom: 10, marginLeft: 4 },
  goalHero: { borderRadius: 14, padding: 14, marginTop: 6 },
  goalHeroSmall: { color: '#fff', opacity: 0.9, fontSize: 13, fontWeight: '600' },
  goalHeroBig: { color: '#fff', fontSize: 30, fontWeight: '900' },
  goalHeroSub: { color: '#fff', fontSize: 15, fontWeight: '700' },
  goalHeroNote: { color: '#fff', opacity: 0.85, fontSize: 12, marginTop: 6 },
  wiRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  wiLabel: { fontSize: 14, color: C.text, flex: 1, paddingRight: 8 },
  wiValue: { fontSize: 15, fontWeight: '800', color: C.text },
  quote: { fontSize: 14, color: C.primary, fontStyle: 'italic', marginTop: 14, marginBottom: 4 },
  scn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, marginBottom: 8 },
  scnLetter: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.primary,
    color: '#fff',
    textAlign: 'center',
    lineHeight: 26,
    fontWeight: '800',
    overflow: 'hidden',
  },
  scnTitle: { fontSize: 15, fontWeight: '800', color: C.text },
  scnAge: { fontSize: 14, fontWeight: '800', maxWidth: 110, textAlign: 'right' },
});

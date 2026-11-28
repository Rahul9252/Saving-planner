import React, { useState } from 'react';
import { View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { Card, Field, Chip, Button, Label, C } from '../ui';
import { BUCKETS } from '../calc';
import { formatINR } from '../format';

export default function Log({ plan, entries, goals = [], onAdd, onDelete, initialGoalId = null }) {
  const [amount, setAmount] = useState('');
  const [bucket, setBucket] = useState('mf');
  const [goalId, setGoalId] = useState(initialGoalId); // null = Retirement (default)
  const goalName = (id) => goals.find((g) => g.id === id)?.name || 'Goal';

  const add = () => {
    const n = Number(amount);
    if (!(n > 0)) return Alert.alert('Enter an amount', 'How much did you invest today?');
    onAdd(n, bucket, goalId);
    setAmount('');
    Alert.alert('Saved ✅', `${formatINR(n)} added to ${goalId ? goalName(goalId) : 'Retirement'}. Recalculated.`);
  };

  const confirmDelete = (e) =>
    Alert.alert('Delete entry?', `${formatINR(e.amount)} on ${e.date}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(e.id) },
    ]);

  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <View>
      <Card>
        <Text style={st.h}>Log an investment</Text>
        <Text style={st.small}>
          {plan.remainingThisMonth > 0
            ? `${formatINR(plan.remainingThisMonth)} left to hit this month's extra target.`
            : "This month's target is done. Anything extra brings your goal closer!"}
          {'\n'}PF, NPS and SIPs set up as auto-investments are added automatically. No need to log them here.
        </Text>
        <View style={{ height: 12 }} />
        <Field label="Amount" value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))} placeholder="e.g. 1000" suffix="₹" />
        <Label>Invest for</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Chip label="🏖️ Retirement" active={!goalId} onPress={() => setGoalId(null)} />
          {goals.map((g) => (
            <Chip key={g.id} label={`🎯 ${g.name}`} active={goalId === g.id} onPress={() => setGoalId(g.id)} />
          ))}
        </View>
        {!goalId ? (
          <>
            <Label>Invested in</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {BUCKETS.map((b) => (
                <Chip key={b.key} label={b.label} active={bucket === b.key} onPress={() => setBucket(b.key)} />
              ))}
            </View>
          </>
        ) : (
          <Text style={[st.small, { marginBottom: 8 }]}>Goes into "{goalName(goalId)}" savings, kept separate from retirement.</Text>
        )}
        <Button title="Save & recalculate" onPress={add} />
      </Card>

      <Card>
        <Text style={st.h}>History</Text>
        {sorted.length === 0 ? <Text style={st.small}>No entries yet. Your first one is a big step!</Text> : null}
        {sorted.map((e) => (
          <Pressable key={e.id} onLongPress={() => confirmDelete(e)} style={st.item}>
            <View>
              <Text style={st.itemAmt}>{formatINR(e.amount)}</Text>
              <Text style={st.small}>
                {e.date} · {e.goalId ? `🎯 ${goalName(e.goalId)}` : BUCKETS.find((b) => b.key === e.bucket)?.label}
                {e.auto ? '  ·  Auto' : ''}
              </Text>
            </View>
            <Pressable onPress={() => confirmDelete(e)} hitSlop={10}>
              <Text style={{ color: C.bad, fontWeight: '700' }}>Delete</Text>
            </Pressable>
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

const st = StyleSheet.create({
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 4 },
  small: { fontSize: 13, color: C.sub, marginTop: 2 },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  itemAmt: { fontSize: 16, fontWeight: '800', color: C.text },
});

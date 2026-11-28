import React, { useState } from 'react';
import { View, Text, Pressable, Alert, Switch } from 'react-native';
import { Card, Field, Button, ProgressBar, Row, C, DateField, Title } from '../ui';
import { goalPlan, parseDate } from '../calc';
import { formatINR, formatShort, formatYears } from '../format';
import { st } from './PlanExtras';

const clean = (v) => v.replace(/[^0-9.]/g, '');
const IDEAS = ['Child education', 'Marriage fund', 'House', 'Emergency fund', 'Car', 'Travel'];

/** Other goals besides retirement, each with its own target, date and monthly amount. */
export default function Goals({ goals, profile, onSave, onDelete, money }) {
  const [form, setForm] = useState(null);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!form.name.trim()) return Alert.alert('Give the goal a name');
    if (!(Number(form.target) > 0)) return Alert.alert('Enter how much it costs today');
    const d = parseDate(form.date);
    if (!d || d <= new Date()) return Alert.alert('Pick a future date for the goal');
    onSave({
      ...form,
      id: form.id || `${Date.now()}`,
      name: form.name.trim(),
      target: Number(form.target),
      saved: Number(form.saved) || 0,
      monthly: Number(form.monthly) || 0,
    });
    setForm(null);
  };

  const totalExtra = goals.reduce((s, g) => s + goalPlan(g, profile).requiredExtra, 0);

  return (
    <View>
      <Card>
        <Title>Other goals</Title>
        <Text style={st.small}>
          Save for things besides retirement. Each goal has its own target and date, and is kept separate from your
          retirement money.
        </Text>
        {goals.length ? (
          <Text style={[st.small, { marginTop: 8, color: totalExtra > 0 ? C.warn : C.good, fontWeight: '700' }]}>
            {totalExtra > 0 ? `Extra needed across goals: ${formatINR(totalExtra)}/month` : 'All goals on track 🎉'}
          </Text>
        ) : null}
      </Card>

      {goals.map((g) => {
        const gp = goalPlan(g, profile);
        return (
          <Card key={g.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[st.h, { flex: 1 }]}>{g.name}</Text>
              <Pressable hitSlop={8} onPress={() => setForm({ ...g, target: String(g.target), saved: String(g.saved || ''), monthly: String(g.monthly || '') })}>
                <Text style={st.link}>Edit</Text>
              </Pressable>
              <Text>{'   '}</Text>
              <Pressable
                hitSlop={8}
                onPress={() =>
                  Alert.alert(`Delete "${g.name}"?`, '', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => onDelete(g.id) },
                  ])
                }
              >
                <Text style={[st.link, { color: C.bad }]}>Delete</Text>
              </Pressable>
            </View>
            <Text style={st.small}>
              {g.date} · in {formatYears(gp.years)}
            </Text>
            <View style={{ marginTop: 10 }}>
              <ProgressBar value={gp.progress} color={gp.onTrack ? C.good : C.primary} />
            </View>
            <Row label={`Cost then${g.inflate === false ? '' : ' (with inflation)'}`} value={money(gp.futureCost, gp.years)} strong />
            <Row label="You'll have" value={money(gp.projected, gp.years)} />
            {gp.onTrack ? (
              <Text style={[st.small, { color: C.good, fontWeight: '700' }]}>On track ✅</Text>
            ) : (
              <Text style={[st.small, { color: C.warn, fontWeight: '700' }]}>
                Add {formatINR(gp.requiredExtra)}/month more{g.monthly ? ` (total ${formatINR(gp.requiredExtra + Number(g.monthly))}/month)` : ''}
              </Text>
            )}
          </Card>
        );
      })}

      {form ? (
        <Card>
          <Text style={st.h}>{form.id ? 'Edit goal' : 'New goal'}</Text>
          {!form.id ? (
            <View style={st.row}>
              {IDEAS.map((i) => (
                <Pressable key={i} onPress={() => set('name')(i)} style={{ marginRight: 8, marginBottom: 8 }}>
                  <Text style={[st.link, { borderWidth: 1, borderColor: C.border, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 }]}>{i}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Field label="Goal name" value={form.name} onChangeText={set('name')} keyboardType="default" placeholder="e.g. Child education" />
          <Field label="How much it costs today" value={form.target} onChangeText={(v) => set('target')(clean(v))} suffix="₹" />
          <View style={st.switchRow}>
            <Text style={st.switchLabel}>Cost will rise with inflation</Text>
            <Switch value={form.inflate !== false} onValueChange={(v) => set('inflate')(v)} />
          </View>
          <DateField label="When you need it" value={form.date} onChange={set('date')} minimumDate={new Date()} />
          <Field label="Already saved for it (optional)" value={form.saved} onChangeText={(v) => set('saved')(clean(v))} suffix="₹" />
          <Field label="Putting in every month (optional)" value={form.monthly} onChangeText={(v) => set('monthly')(clean(v))} suffix="₹ / month" />
          <Field
            label="Expected growth (optional)"
            value={form.growth}
            onChangeText={(v) => set('growth')(clean(v))}
            placeholder={String(profile.expectedReturn)}
            suffix="% / yr"
            hint="Leave blank to use your expected return."
          />
          <Button title={form.id ? 'Save changes' : 'Add goal'} onPress={save} />
          <Button title="Cancel" variant="outline" onPress={() => setForm(null)} />
        </Card>
      ) : (
        <Button title="+ Add a goal" onPress={() => setForm({ name: '', target: '', date: '', saved: '', monthly: '', inflate: true, growth: '' })} style={{ marginBottom: 20 }} />
      )}
    </View>
  );
}

import React, { useState } from 'react';
import { View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { Card, Field, Chip, Button, Label, C } from '../ui';
import { BUCKETS, parseDate, dateKey } from '../calc';
import { formatINR } from '../format';

const TYPES = [
  { key: 'pf', label: 'PF / EPF' },
  { key: 'nps', label: 'NPS' },
  { key: 'mf', label: 'MF SIP' },
  { key: 'fd', label: 'RD / FD' },
];
const typeLabel = (k) => TYPES.find((t) => t.key === k)?.label || k;
const ord = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const EMPTY = { bucket: 'pf', amount: '', day: '1', endType: 'retirement', endAge: '', endDate: '', stepUp: '' };

function untilText(it) {
  if (it.endType === 'age') return `until age ${it.endAge}`;
  if (it.endType === 'date') return `until ${it.endDate}`;
  return 'until retirement';
}

/** "Monthly auto-investments" section on the Invest tab. */
export default function Recurring({ items, profile, onSave, onDelete }) {
  const [form, setForm] = useState(null); // null = closed; object = editing/adding
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const num = (k) => (v) => set(k)(v.replace(/[^0-9.]/g, ''));

  const save = () => {
    const amount = Number(form.amount);
    const day = Number(form.day);
    if (!(amount > 0)) return Alert.alert('Enter the monthly amount');
    if (!(day >= 1 && day <= 31)) return Alert.alert('Day of month should be 1 to 31');
    if (form.endType === 'age' && !(Number(form.endAge) > 0)) return Alert.alert('Enter the age it stops at');
    if (form.endType === 'date' && !parseDate(form.endDate)) return Alert.alert('Enter the end date as DD-MM-YYYY');
    onSave({
      id: form.id || `${Date.now()}`,
      startDate: form.startDate || dateKey(),
      processed: form.processed || [],
      paused: form.paused || false,
      bucket: form.bucket,
      amount,
      day,
      endType: form.endType,
      endAge: form.endType === 'age' ? Number(form.endAge) : '',
      endDate: form.endType === 'date' ? form.endDate : '',
      stepUp: Number(form.stepUp) || 0,
    });
    setForm(null);
  };

  const remove = (it) =>
    Alert.alert('Delete auto-investment?', `${typeLabel(it.bucket)} ${formatINR(it.amount)}/month`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(it.id) },
    ]);

  return (
    <Card>
      <Text style={st.h}>Monthly auto-investments</Text>
      <Text style={st.small}>
        PF, NPS, SIPs that happen every month. They're counted in your plan, and the app asks you to confirm each
        credit, so you don't have to type it in.
      </Text>

      {items.length === 0 && !form ? <Text style={[st.small, { marginTop: 10 }]}>None added yet.</Text> : null}

      {items.map((it) => (
        <View key={it.id} style={[st.item, it.paused && { opacity: 0.5 }]}>
          <View style={{ flex: 1 }}>
            <Text style={st.itemTitle}>
              {typeLabel(it.bucket)} · {formatINR(it.amount)}/mo
            </Text>
            <Text style={st.small}>
              On the {ord(Number(it.day))} · {untilText(it)}
              {Number(it.stepUp) ? ` · +${it.stepUp}%/yr` : ''}
              {it.paused ? ' · paused' : ''}
            </Text>
          </View>
          <Pressable hitSlop={8} onPress={() => onSave({ ...it, paused: !it.paused })}>
            <Text style={st.link}>{it.paused ? 'Resume' : 'Pause'}</Text>
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() =>
              setForm({ ...it, amount: String(it.amount), day: String(it.day), endAge: String(it.endAge || ''), stepUp: String(it.stepUp || '') })
            }
          >
            <Text style={st.link}>Edit</Text>
          </Pressable>
          <Pressable hitSlop={8} onPress={() => remove(it)}>
            <Text style={[st.link, { color: C.bad }]}>Delete</Text>
          </Pressable>
        </View>
      ))}

      {form ? (
        <View style={st.form}>
          <Label>Type</Label>
          <View style={st.row}>
            {TYPES.map((t) => (
              <Chip key={t.key} label={t.label} active={form.bucket === t.key} onPress={() => set('bucket')(t.key)} />
            ))}
          </View>
          <Field
            label="Amount per month"
            value={form.amount}
            onChangeText={num('amount')}
            placeholder="e.g. 7200"
            suffix="₹"
            hint={form.bucket === 'pf' ? 'Your share + employer share, as on your payslip.' : undefined}
          />
          <Field label="Credited on day of month" value={form.day} onChangeText={num('day')} keyboardType="number-pad" placeholder="1" />
          <Label>Runs until</Label>
          <View style={st.row}>
            <Chip label="Retirement" active={form.endType === 'retirement'} onPress={() => set('endType')('retirement')} />
            <Chip label="An age" active={form.endType === 'age'} onPress={() => set('endType')('age')} />
            <Chip label="A date" active={form.endType === 'date'} onPress={() => set('endType')('date')} />
          </View>
          {form.endType === 'age' ? (
            <Field label="Stops at age (e.g. quit job at 45)" value={form.endAge} onChangeText={num('endAge')} keyboardType="number-pad" suffix="years" />
          ) : null}
          {form.endType === 'date' ? (
            <Field
              label="Stops on (e.g. stop SIP)"
              value={form.endDate}
              onChangeText={(v) => set('endDate')(v.replace(/[^0-9\-/]/g, ''))}
              keyboardType="numbers-and-punctuation"
              placeholder="DD-MM-YYYY"
            />
          ) : null}
          <Field
            label="Yearly increase (optional)"
            value={form.stepUp}
            onChangeText={num('stepUp')}
            placeholder="0"
            suffix="% / yr"
            hint="Salary hike for PF, or SIP step-up. Leave 0 if it stays the same."
          />
          <Button title={form.id ? 'Save changes' : 'Add auto-investment'} onPress={save} />
          <Button title="Cancel" variant="outline" onPress={() => setForm(null)} />
        </View>
      ) : (
        <Button title="+ Add auto-investment" variant="outline" onPress={() => setForm({ ...EMPTY })} />
      )}
    </Card>
  );
}

/** Card on Home asking to confirm credits that have fallen due. Three choices per credit. */
export function PendingCredits({ pending, onConfirm, onSkip, onConfirmAll }) {
  const [editing, setEditing] = useState(null); // key = itemId|date
  const [value, setValue] = useState('');
  if (!pending.length) return null;

  return (
    <Card style={{ borderWidth: 2, borderColor: C.warn }}>
      <Text style={st.h}>Confirm auto-investments</Text>
      <Text style={st.small}>These were due. Confirm to add them to your balances.</Text>
      {pending.map((p) => {
        const key = `${p.itemId}|${p.date}`;
        const isEditing = editing === key;
        return (
          <View key={key} style={st.pending}>
            <Text style={st.itemTitle}>
              {typeLabel(p.bucket)} · {formatINR(p.amount)}
            </Text>
            <Text style={st.small}>Due {p.date.split('-').reverse().join('-')}</Text>
            {isEditing ? (
              <View>
                <Field label="Actual amount" value={value} onChangeText={(v) => setValue(v.replace(/[^0-9.]/g, ''))} suffix="₹" />
                <View style={st.row}>
                  <Chip
                    label="Save"
                    active
                    onPress={() => {
                      const n = Number(value);
                      if (!(n > 0)) return Alert.alert('Enter the amount');
                      onConfirm(p, n);
                      setEditing(null);
                    }}
                  />
                  <Chip label="Cancel" onPress={() => setEditing(null)} />
                </View>
              </View>
            ) : (
              <View style={st.row}>
                <Chip label="✅ Confirm" active onPress={() => onConfirm(p, p.amount)} />
                <Chip
                  label="✏️ Change amount"
                  onPress={() => {
                    setEditing(key);
                    setValue(String(p.amount));
                  }}
                />
                <Chip label="⏭️ Skip" onPress={() => onSkip(p)} />
              </View>
            )}
          </View>
        );
      })}
      {pending.length > 1 ? <Button title={`Confirm all (${pending.length})`} onPress={onConfirmAll} /> : null}
    </Card>
  );
}

const st = StyleSheet.create({
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 4 },
  small: { fontSize: 13, color: C.sub, marginTop: 2 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  itemTitle: { fontSize: 15, fontWeight: '800', color: C.text },
  link: { color: C.primary, fontWeight: '700', fontSize: 13 },
  form: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  pending: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
});

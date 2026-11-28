import React, { useState } from 'react';
import { View, Text, Pressable, Alert, Switch, StyleSheet } from 'react-native';
import { Card, Field, Chip, Button, Label, C, DateField } from '../ui';
import { parseDate } from '../calc';
import { formatINR } from '../format';

const clean = (v) => v.replace(/[^0-9.]/g, '');

function ItemRow({ title, sub, onEdit, onDelete }) {
  return (
    <View style={st.item}>
      <View style={{ flex: 1 }}>
        <Text style={st.itemTitle}>{title}</Text>
        <Text style={st.small}>{sub}</Text>
      </View>
      <Pressable hitSlop={8} onPress={onEdit}>
        <Text style={st.link}>Edit</Text>
      </Pressable>
      <Pressable hitSlop={8} onPress={onDelete}>
        <Text style={[st.link, { color: C.bad }]}>Delete</Text>
      </Pressable>
    </View>
  );
}

const confirmDelete = (what, onYes) =>
  Alert.alert(`Delete ${what}?`, '', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onYes },
  ]);

/** One-time future money in (bonus, maturity) or out (car, house down payment). */
export function FutureEvents({ items, onSave, onDelete }) {
  const [form, setForm] = useState(null);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!form.label.trim()) return Alert.alert('Give it a name', 'e.g. "Bonus" or "Car"');
    if (!(Number(form.amount) > 0)) return Alert.alert('Enter the amount');
    const d = parseDate(form.date);
    if (!d || d <= new Date()) return Alert.alert('Pick a future date');
    onSave({ ...form, id: form.id || `${Date.now()}`, amount: Number(form.amount), label: form.label.trim() });
    setForm(null);
  };

  const sorted = [...items].sort((a, b) => (parseDate(a.date) || 0) - (parseDate(b.date) || 0));

  return (
    <Card>
      <Text style={st.h}>Future money in / out</Text>
      <Text style={st.small}>
        One-time amounts on a date: bonus or maturity coming in, or a car, house down payment or wedding going out. Your plan
        adjusts for them.
      </Text>
      {sorted.map((ev) => (
        <ItemRow
          key={ev.id}
          title={`${ev.type === 'in' ? '⬆️' : '⬇️'} ${ev.label} · ${formatINR(ev.amount)}`}
          sub={`${ev.type === 'in' ? 'Money in' : 'Money out'} on ${ev.date}`}
          onEdit={() => setForm({ ...ev, amount: String(ev.amount) })}
          onDelete={() => confirmDelete(ev.label, () => onDelete(ev.id))}
        />
      ))}
      {form ? (
        <View style={st.form}>
          <View style={st.row}>
            <Chip label="⬆️ Money in" active={form.type === 'in'} onPress={() => set('type')('in')} />
            <Chip label="⬇️ Money out" active={form.type === 'out'} onPress={() => set('type')('out')} />
          </View>
          <Field label="Name" value={form.label} onChangeText={set('label')} keyboardType="default" placeholder={form.type === 'in' ? 'e.g. Bonus, FD maturity' : 'e.g. Car, House down payment'} />
          <Field label="Amount" value={form.amount} onChangeText={(v) => set('amount')(clean(v))} suffix="₹" hint="The amount on that date (not adjusted for inflation)." />
          <DateField label="When" value={form.date} onChange={set('date')} minimumDate={new Date()} />
          <Button title={form.id ? 'Save changes' : 'Add'} onPress={save} />
          <Button title="Cancel" variant="outline" onPress={() => setForm(null)} />
        </View>
      ) : (
        <Button title="+ Add money in / out" variant="outline" onPress={() => setForm({ type: 'in', label: '', amount: '', date: '' })} />
      )}
    </Card>
  );
}

/** Income after retirement (pension, rent, annuity) — reduces the corpus you need. */
export function RetirementIncome({ items, profile, incomeSaves, onSave, onDelete, formatMoney }) {
  const [form, setForm] = useState(null);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!form.label.trim()) return Alert.alert('Give it a name', 'e.g. "Pension" or "Rent"');
    if (!(Number(form.monthly) > 0)) return Alert.alert('Enter the monthly amount');
    onSave({
      ...form,
      id: form.id || `${Date.now()}`,
      label: form.label.trim(),
      monthly: Number(form.monthly),
      startAge: form.startAge ? Number(form.startAge) : '',
    });
    setForm(null);
  };

  return (
    <Card>
      <Text style={st.h}>Income after retirement</Text>
      <Text style={st.small}>Pension, rent or annuity you'll receive. It reduces how much you need to save.</Text>
      {incomeSaves > 0 ? (
        <Text style={[st.small, { color: C.good, fontWeight: '700', marginTop: 6 }]}>
          This income cuts the money you need at retirement by {formatMoney(incomeSaves)} 🎉 (in rupees of that time)
        </Text>
      ) : null}
      {items.map((it) => (
        <ItemRow
          key={it.id}
          title={`${it.label} · ${formatINR(it.monthly)}/mo`}
          sub={`${it.startAge ? `From age ${it.startAge}` : `From retirement (${profile.retireAge})`} · ${
            it.inflationLinked ? 'rises with inflation' : 'fixed amount'
          }`}
          onEdit={() => setForm({ ...it, monthly: String(it.monthly), startAge: String(it.startAge || '') })}
          onDelete={() => confirmDelete(it.label, () => onDelete(it.id))}
        />
      ))}
      {form ? (
        <View style={st.form}>
          <Field label="Name" value={form.label} onChangeText={set('label')} keyboardType="default" placeholder="e.g. Pension, Rent" />
          <Field
            label="Amount per month"
            value={form.monthly}
            onChangeText={(v) => set('monthly')(clean(v))}
            suffix="₹"
            hint={form.inflationLinked ? "In today's money, it will grow with inflation." : 'The fixed amount you will receive.'}
          />
          <View style={st.switchRow}>
            <Text style={st.switchLabel}>Rises with inflation (like rent)</Text>
            <Switch value={!!form.inflationLinked} onValueChange={set('inflationLinked')} />
          </View>
          <Field
            label="Starts at age (optional)"
            value={form.startAge}
            onChangeText={(v) => set('startAge')(clean(v))}
            keyboardType="number-pad"
            suffix="years"
            hint="Leave blank if it starts when you retire."
          />
          <Button title={form.id ? 'Save changes' : 'Add income'} onPress={save} />
          <Button title="Cancel" variant="outline" onPress={() => setForm(null)} />
        </View>
      ) : (
        <Button
          title="+ Add pension / rent"
          variant="outline"
          onPress={() => setForm({ label: '', monthly: '', inflationLinked: true, startAge: '' })}
        />
      )}
    </Card>
  );
}

export const st = StyleSheet.create({
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 4 },
  small: { fontSize: 13, color: C.sub, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  itemTitle: { fontSize: 15, fontWeight: '800', color: C.text },
  link: { color: C.primary, fontWeight: '700', fontSize: 13 },
  form: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6, marginBottom: 6 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, marginBottom: 10 },
  switchLabel: { fontSize: 15, color: C.text, fontWeight: '600', flex: 1, paddingRight: 8 },
});

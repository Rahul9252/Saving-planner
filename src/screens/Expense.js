// Expense tracker: balance on top, add expense below it, history, add income at the bottom.
import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, FlatList, Alert, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { C } from '../ui';
import { Empty } from './Todo';

const rupees = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const fmt = (iso) => {
  const d = new Date(iso);
  return (
    d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ', ' +
    d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  );
};

function EntryForm({ color, label, notePh, onAdd }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const value = parseFloat(amount.replace(/,/g, ''));
  const valid = value > 0;
  const add = () => {
    if (!valid) return;
    onAdd(Math.round(value * 100) / 100, note.trim());
    setAmount('');
    setNote('');
  };
  return (
    <View style={s.form}>
      <Text style={[s.formLabel, { color }]}>{label}</Text>
      <View style={[s.row, { gap: 8 }]}>
        <TextInput
          style={[s.input, { width: 110 }]}
          placeholder="Amount"
          placeholderTextColor={C.sub}
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
        />
        <TextInput
          style={[s.input, { flex: 1 }]}
          placeholder={notePh}
          placeholderTextColor={C.sub}
          value={note}
          onChangeText={setNote}
          onSubmitEditing={add}
          returnKeyType="done"
        />
        <Pressable style={[s.addBtn, { backgroundColor: color }, !valid && { opacity: 0.4 }]} onPress={add}>
          <Text style={s.addBtnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function Expense({ entries, onAdd, onDelete }) {
  const income = entries.filter((e) => e.type === 'income').reduce((a, e) => a + e.amount, 0);
  const spent = entries.filter((e) => e.type === 'expense').reduce((a, e) => a + e.amount, 0);
  const balance = income - spent;
  const list = [...entries].sort((a, b) => b.at.localeCompare(a.at));

  const ask = (e) =>
    Alert.alert(e.type === 'income' ? 'Income' : 'Expense', `${rupees(e.amount)}${e.note ? ' — ' + e.note : ''}\n${fmt(e.at)}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(e.id) },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.balanceCard}>
        <Text style={s.balanceLabel}>Balance</Text>
        <Text style={[s.balanceValue, balance < 0 && { color: '#FFC9C9' }]}>{rupees(balance)}</Text>
        <View style={[s.row, { marginTop: 10, gap: 20 }]}>
          <Text style={s.balanceSub}>Income {rupees(income)}</Text>
          <Text style={s.balanceSub}>Spent {rupees(spent)}</Text>
        </View>
      </View>

      <EntryForm color={C.bad} label="Add expense" notePh="Spent on…" onAdd={(a, n) => onAdd('expense', a, n)} />

      <FlatList
        style={{ flex: 1 }}
        data={list}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Empty text="No entries yet. Add income at the bottom and expenses at the top." />}
        renderItem={({ item }) => {
          const isIn = item.type === 'income';
          return (
            <Pressable style={s.item} onPress={() => ask(item)}>
              <View style={{ flex: 1 }}>
                <Text style={s.itemTitle}>{item.note || (isIn ? 'Income' : 'Expense')}</Text>
                <Text style={s.date}>{fmt(item.at)}</Text>
              </View>
              <Text style={[s.amt, { color: isIn ? C.good : C.bad }]}>
                {isIn ? '+' : '−'}
                {rupees(item.amount)}
              </Text>
            </Pressable>
          );
        }}
      />

      <View style={{ borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.card }}>
        <EntryForm color={C.good} label="Add income" notePh="Source (salary, freelance…)" onAdd={(a, n) => onAdd('income', a, n)} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  balanceCard: { marginHorizontal: 16, marginTop: 12, borderRadius: 16, padding: 18, backgroundColor: C.primary },
  balanceLabel: { color: '#DBE7FE', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  balanceValue: { color: '#fff', fontSize: 34, fontWeight: '900', marginTop: 2 },
  balanceSub: { color: '#DBE7FE', fontSize: 14, fontWeight: '700' },
  form: { paddingHorizontal: 16, paddingVertical: 10 },
  formLabel: { fontSize: 13, fontWeight: '800', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.text, borderWidth: 1, borderColor: C.border },
  addBtn: { width: 46, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 22 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  itemTitle: { fontSize: 16, fontWeight: '700', color: C.text },
  date: { marginTop: 4, fontSize: 12, color: C.sub },
  amt: { fontSize: 16, fontWeight: '800', marginLeft: 10 },
});

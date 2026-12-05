// Expense tracker: balance on top, add expense below it, expected payments + history,
// add income (received now or expected later) at the bottom.
import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, Pressable, FlatList, Alert, Modal, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { C, DateField } from '../ui';
import { Empty } from './Todo';
import { daysUntil, parseDue } from '../todoDates';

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

const toNumber = (t) => {
  const v = parseFloat(String(t).replace(/,/g, ''));
  return v > 0 ? Math.round(v * 100) / 100 : 0;
};

/** "Due today" / "in 3 days" / "12 days late" for an expected payment. */
function dueInfo(due) {
  const n = daysUntil(due);
  if (n === null) return { text: 'No date', color: C.sub };
  const date = parseDue(due).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  if (n === 0) return { text: `Due today · ${date}`, color: C.warn };
  if (n < 0) return { text: `${-n} day${n === -1 ? '' : 's'} late · ${date}`, color: C.bad };
  return { text: `In ${n} day${n === 1 ? '' : 's'} · ${date}`, color: C.primary };
}

function ExpenseForm({ onAdd }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const value = toNumber(amount);
  const add = () => {
    if (!value) return;
    onAdd(value, note.trim());
    setAmount('');
    setNote('');
  };
  return (
    <View style={s.form}>
      <Text style={[s.formLabel, { color: C.bad }]}>Add expense</Text>
      <View style={[s.row, { gap: 8 }]}>
        <TextInput style={[s.input, { width: 110 }]} placeholder="Amount" placeholderTextColor={C.sub}
          keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
        <TextInput style={[s.input, { flex: 1 }]} placeholder="Spent on…" placeholderTextColor={C.sub}
          value={note} onChangeText={setNote} onSubmitEditing={add} returnKeyType="done" />
        <Pressable style={[s.addBtn, { backgroundColor: C.bad }, !value && { opacity: 0.4 }]} onPress={add}>
          <Text style={s.addBtnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

function IncomeForm({ onAddReceived, onAddExpected }) {
  const [mode, setMode] = useState('received');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [due, setDue] = useState('');
  const value = toNumber(amount);
  const expected = mode === 'expected';
  const color = expected ? C.warn : C.good;
  const add = () => {
    if (!value) return;
    if (expected) onAddExpected(value, note.trim(), due);
    else onAddReceived(value, note.trim());
    setAmount('');
    setNote('');
    setDue('');
  };
  return (
    <View style={s.form}>
      <View style={[s.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
        <Text style={[s.formLabel, { color, marginBottom: 0 }]}>Add income</Text>
        <View style={s.segment}>
          {['received', 'expected'].map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[s.segBtn, mode === m && s.segBtnOn]}>
              <Text style={[s.segText, mode === m && { color: m === 'expected' ? C.warn : C.good }]}>
                {m === 'received' ? 'Received' : 'Expected'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={[s.row, { gap: 8 }]}>
        <TextInput style={[s.input, { width: 110 }]} placeholder="Amount" placeholderTextColor={C.sub}
          keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
        <TextInput style={[s.input, { flex: 1 }]}
          placeholder={expected ? 'Client / who owes you' : 'Source (salary, freelance…)'}
          placeholderTextColor={C.sub} value={note} onChangeText={setNote} onSubmitEditing={add} returnKeyType="done" />
        <Pressable style={[s.addBtn, { backgroundColor: color }, !value && { opacity: 0.4 }]} onPress={add}>
          <Text style={s.addBtnText}>+</Text>
        </Pressable>
      </View>
      {expected && (
        <View style={{ marginTop: 8, marginBottom: -14 }}>
          <DateField value={due} onChange={setDue} placeholder="Expected by (optional) — tap to pick" />
        </View>
      )}
    </View>
  );
}

/** Options for an expected payment (a sheet, since Android alerts allow only 3 buttons). */
function ExpectedMenu({ item, onClose, onFull, onPart, onEdit, onDelete }) {
  if (!item) return null;
  const Opt = ({ label, color = C.text, onPress }) => (
    <Pressable style={s.menuOpt} onPress={onPress}>
      <Text style={[s.menuText, { color }]}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.modalWrap} onPress={onClose}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.sheetTitle}>{item.note || 'Expected payment'}</Text>
          <Text style={s.muted}>
            {rupees(item.amount)} pending{item.original > item.amount ? ` (of ${rupees(item.original)})` : ''}
          </Text>
          <View style={{ marginTop: 12 }}>
            <Opt label={`✅ Received in full (${rupees(item.amount)})`} color={C.good} onPress={() => onFull(item)} />
            <Opt label="➗ Received part…" onPress={() => onPart(item)} />
            <Opt label="✏️ Edit" onPress={() => onEdit(item)} />
            <Opt label="🗑 Delete" color={C.bad} onPress={() => onDelete(item)} />
            <Opt label="Cancel" color={C.sub} onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Bottom sheet for "Received part" and "Edit" on an expected payment. */
function ExpectedSheet({ item, mode, onClose, onReceive, onSave }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [due, setDue] = useState('');
  useEffect(() => {
    if (!item) return;
    setAmount(mode === 'edit' ? String(item.amount) : '');
    setNote(item.note || '');
    setDue(item.due || '');
  }, [item, mode]);
  if (!item) return null;
  const value = toNumber(amount);
  const tooMuch = mode === 'part' && value > item.amount;
  const ok = value > 0 && !tooMuch;
  const submit = () => {
    if (!ok) return;
    if (mode === 'part') onReceive(item.id, value);
    else onSave(item.id, { amount: value, note: note.trim(), due });
    onClose();
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.modalWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>{mode === 'part' ? 'How much came in?' : 'Edit expected payment'}</Text>
          {mode === 'part' ? (
            <Text style={s.muted}>
              {item.note || 'Expected payment'} · {rupees(item.amount)} pending. The rest stays as expected.
            </Text>
          ) : null}
          <TextInput style={[s.input, { marginTop: 12 }]} placeholder="Amount" placeholderTextColor={C.sub}
            keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus />
          {tooMuch && <Text style={[s.muted, { color: C.bad, marginTop: 4 }]}>That's more than the {rupees(item.amount)} pending.</Text>}
          {mode === 'edit' && (
            <>
              <TextInput style={[s.input, { marginTop: 10 }]} placeholder="Client / who owes you" placeholderTextColor={C.sub}
                value={note} onChangeText={setNote} />
              <View style={{ marginTop: 10, marginBottom: -14 }}>
                <DateField value={due} onChange={setDue} placeholder="Expected by (optional)" />
              </View>
              {!!due && (
                <Pressable onPress={() => setDue('')} style={{ marginTop: 16 }}>
                  <Text style={{ color: C.bad, fontWeight: '700' }}>Remove date</Text>
                </Pressable>
              )}
            </>
          )}
          <View style={[s.row, { marginTop: 18, gap: 10 }]}>
            <Pressable style={[s.actionBtn, s.ghostBtn]} onPress={onClose}>
              <Text style={[s.actionText, { color: C.text }]}>Cancel</Text>
            </Pressable>
            <Pressable style={[s.actionBtn, { backgroundColor: mode === 'part' ? C.good : C.primary, flex: 2 }, !ok && { opacity: 0.4 }]} onPress={submit}>
              <Text style={s.actionText}>{mode === 'part' ? 'Add to income' : 'Save'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function Expense({
  entries, expected, onAdd, onDelete, onAddExpected, onReceiveExpected, onUpdateExpected, onDeleteExpected,
}) {
  const [showExpected, setShowExpected] = useState(true);
  const [sheet, setSheet] = useState(null); // { item, mode: 'part' | 'edit' }

  const income = entries.filter((e) => e.type === 'income').reduce((a, e) => a + e.amount, 0);
  const spent = entries.filter((e) => e.type === 'expense').reduce((a, e) => a + e.amount, 0);
  const balance = income - spent;
  const owed = expected.reduce((a, e) => a + e.amount, 0);
  const list = [...entries].sort((a, b) => b.at.localeCompare(a.at));
  // Late first, then soonest; undated last
  const pendingList = [...expected].sort((a, b) => {
    const da = parseDue(a.due), db = parseDue(b.due);
    if (da && db) return da - db;
    return da ? -1 : db ? 1 : a.createdAt.localeCompare(b.createdAt);
  });

  const askEntry = (e) =>
    Alert.alert(e.type === 'income' ? 'Income' : 'Expense', `${rupees(e.amount)}${e.note ? ' — ' + e.note : ''}\n${fmt(e.at)}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(e.id) },
    ]);

  const askExpected = (x) => setSheet({ item: x, mode: 'menu' });
  const confirmDeleteExpected = (x) =>
    Alert.alert('Delete expected payment?', 'Use this if it will never be paid.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDeleteExpected(x.id) },
    ]);

  const header =
    pendingList.length > 0 ? (
      <View style={s.expectedBox}>
        <Pressable style={[s.row, { justifyContent: 'space-between' }]} onPress={() => setShowExpected((v) => !v)}>
          <Text style={s.expectedTitle}>⏳ Expected ({pendingList.length}) · {rupees(owed)}</Text>
          <Text style={s.muted}>{showExpected ? 'Hide' : 'Show'}</Text>
        </Pressable>
        {showExpected &&
          pendingList.map((x) => {
            const d = dueInfo(x.due);
            return (
              <Pressable key={x.id} style={s.expectedRow} onPress={() => askExpected(x)}>
                <View style={{ flex: 1 }}>
                  <Text style={s.itemTitle}>{x.note || 'Expected payment'}</Text>
                  <Text style={[s.date, { color: d.color, fontWeight: '700' }]}>{d.text}</Text>
                  {x.original > x.amount && (
                    <Text style={s.date}>{rupees(x.original - x.amount)} of {rupees(x.original)} received</Text>
                  )}
                </View>
                <Text style={[s.amt, { color: C.warn }]}>{rupees(x.amount)}</Text>
              </Pressable>
            );
          })}
        {showExpected && <Text style={[s.muted, { marginTop: 4 }]}>Tap a payment when the money arrives.</Text>}
      </View>
    ) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.balanceCard}>
        <Text style={s.balanceLabel}>Balance</Text>
        <Text style={[s.balanceValue, balance < 0 && { color: '#FFC9C9' }]}>{rupees(balance)}</Text>
        <View style={[s.row, { marginTop: 10, gap: 20 }]}>
          <Text style={s.balanceSub}>Income {rupees(income)}</Text>
          <Text style={s.balanceSub}>Spent {rupees(spent)}</Text>
        </View>
        {owed > 0 && (
          <Text style={s.balanceExpected}>
            + {rupees(owed)} expected → {rupees(balance + owed)} if all paid
          </Text>
        )}
      </View>

      <ExpenseForm onAdd={(a, n) => onAdd('expense', a, n)} />

      <FlatList
        style={{ flex: 1 }}
        data={list}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={<Empty text="No entries yet. Add income at the bottom and expenses at the top." />}
        renderItem={({ item }) => {
          const isIn = item.type === 'income';
          return (
            <Pressable style={s.item} onPress={() => askEntry(item)}>
              <View style={{ flex: 1 }}>
                <Text style={s.itemTitle}>{item.note || (isIn ? 'Income' : 'Expense')}</Text>
                <Text style={s.date}>
                  {fmt(item.at)}
                  {item.fromExpected ? '  ·  ✓ was expected' : ''}
                </Text>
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
        <IncomeForm onAddReceived={(a, n) => onAdd('income', a, n)} onAddExpected={onAddExpected} />
      </View>

      <ExpectedMenu
        item={sheet?.mode === 'menu' ? sheet.item : null}
        onClose={() => setSheet(null)}
        onFull={(x) => { onReceiveExpected(x.id, x.amount); setSheet(null); }}
        onPart={(x) => setSheet({ item: x, mode: 'part' })}
        onEdit={(x) => setSheet({ item: x, mode: 'edit' })}
        onDelete={(x) => { setSheet(null); confirmDeleteExpected(x); }}
      />
      <ExpectedSheet
        item={sheet && sheet.mode !== 'menu' ? sheet.item : null}
        mode={sheet?.mode}
        onClose={() => setSheet(null)}
        onReceive={onReceiveExpected}
        onSave={onUpdateExpected}
      />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  muted: { color: C.sub, fontSize: 13 },
  balanceCard: { marginHorizontal: 16, marginTop: 12, borderRadius: 16, padding: 18, backgroundColor: C.primary },
  balanceLabel: { color: '#DBE7FE', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  balanceValue: { color: '#fff', fontSize: 34, fontWeight: '900', marginTop: 2 },
  balanceSub: { color: '#DBE7FE', fontSize: 14, fontWeight: '700' },
  balanceExpected: { color: '#FFE7B3', fontSize: 14, fontWeight: '700', marginTop: 8 },
  form: { paddingHorizontal: 16, paddingVertical: 10 },
  formLabel: { fontSize: 13, fontWeight: '800', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.text, borderWidth: 1, borderColor: C.border },
  addBtn: { width: 46, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 22 },
  segment: { flexDirection: 'row', backgroundColor: C.track, borderRadius: 10, padding: 2 },
  segBtn: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: 8 },
  segBtnOn: { backgroundColor: '#fff' },
  segText: { fontSize: 13, fontWeight: '700', color: C.sub },
  expectedBox: { backgroundColor: '#FFF7E8', borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#F6DDAE' },
  expectedTitle: { fontSize: 15, fontWeight: '800', color: '#8A5300' },
  expectedRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, padding: 10, marginTop: 8 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  itemTitle: { fontSize: 16, fontWeight: '700', color: C.text },
  date: { marginTop: 4, fontSize: 12, color: C.sub },
  amt: { fontSize: 16, fontWeight: '800', marginLeft: 10 },
  actionBtn: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  ghostBtn: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  modalWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 },
  menuOpt: { paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.border },
  menuText: { fontSize: 16, fontWeight: '700' },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: C.text, marginBottom: 6 },
});

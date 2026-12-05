// To-do: Pending (multi-select, notes, complete with a comment) and Completed.
import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TextInput, Pressable, FlatList, Modal, Alert, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { C, DateField } from '../ui';
import { parseDue, dueLabel } from '../todoDates';

const fmt = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return (
    d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ', ' +
    d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  );
};

function Checkbox({ checked, color = C.primary }) {
  return (
    <View style={[s.box, checked && { backgroundColor: color, borderColor: color }]}>
      {checked && <Text style={s.tick}>✓</Text>}
    </View>
  );
}

export default function Todo({ tasks, onAdd, onUpdate, onComplete, onReopen, onDelete }) {
  const [view, setView] = useState('pending');
  // Dated tasks first (soonest on top), then undated ones (newest first)
  const pending = useMemo(
    () =>
      tasks
        .filter((t) => !t.done)
        .sort((a, b) => {
          const da = parseDue(a.due), db = parseDue(b.due);
          if (da && db) return da - db;
          if (da) return -1;
          if (db) return 1;
          return b.createdAt.localeCompare(a.createdAt);
        }),
    [tasks]
  );
  const completed = useMemo(
    () => tasks.filter((t) => t.done).sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
    [tasks]
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Text style={s.title}>To-do</Text>
        <View style={s.segment}>
          <SegBtn label={`Pending (${pending.length})`} active={view === 'pending'} onPress={() => setView('pending')} />
          <SegBtn label={`Completed (${completed.length})`} active={view === 'completed'} onPress={() => setView('completed')} />
        </View>
      </View>
      {view === 'pending' ? (
        <Pending tasks={pending} onAdd={onAdd} onUpdate={onUpdate} onComplete={onComplete} onDelete={onDelete} />
      ) : (
        <Completed tasks={completed} onReopen={onReopen} onDelete={onDelete} />
      )}
    </View>
  );
}

function SegBtn({ label, active, onPress }) {
  return (
    <Pressable style={[s.segBtn, active && s.segBtnOn]} onPress={onPress}>
      <Text style={[s.segText, active && s.segTextOn]}>{label}</Text>
    </Pressable>
  );
}

function DueTag({ due }) {
  const l = dueLabel(due);
  if (!l) return null;
  const color = l.tone === 'bad' ? C.bad : l.tone === 'warn' ? C.warn : C.primary;
  return (
    <View style={[s.dueTag, { borderColor: color }]}>
      <Text style={[s.dueText, { color }]}>📅 {l.text}</Text>
    </View>
  );
}

function DuePicker({ value, onChange }) {
  return (
    <View style={{ marginTop: 10 }}>
      <DateField
        label="Due date (optional) — reminder at 9 AM"
        value={value}
        onChange={onChange}
        placeholder="No due date"
        minimumDate={new Date()}
      />
      {!!value && (
        <Pressable onPress={() => onChange('')} style={{ marginTop: -8 }}>
          <Text style={[s.link, { color: C.bad, marginTop: 0 }]}>Remove due date</Text>
        </Pressable>
      )}
    </View>
  );
}

function Pending({ tasks, onAdd, onUpdate, onComplete, onDelete }) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [due, setDue] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [selected, setSelected] = useState([]);
  const [doneModal, setDoneModal] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    setSelected((sel) => sel.filter((id) => tasks.some((t) => t.id === id)));
  }, [tasks]);

  const toggle = (id) => setSelected((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]));
  const allSelected = tasks.length > 0 && selected.length === tasks.length;

  const add = () => {
    const t = title.trim();
    if (!t) return;
    onAdd(t, note.trim(), due);
    setTitle('');
    setNote('');
    setDue('');
    setShowNote(false);
  };

  const confirmDelete = () =>
    Alert.alert('Delete work', `Delete ${selected.length} selected item(s)?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { onDelete(selected); setSelected([]); } },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.addCard}>
        <View style={s.row}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            placeholder="Add pending work…"
            placeholderTextColor={C.sub}
            value={title}
            onChangeText={setTitle}
            onSubmitEditing={add}
            returnKeyType="done"
          />
          <Pressable style={[s.addBtn, !title.trim() && { opacity: 0.4 }]} onPress={add}>
            <Text style={s.addBtnText}>Add</Text>
          </Pressable>
        </View>
        {showNote ? (
          <>
            <TextInput
              style={[s.input, s.noteInput]}
              placeholder="Note (optional)"
              placeholderTextColor={C.sub}
              value={note}
              onChangeText={setNote}
              multiline
            />
            <DuePicker value={due} onChange={setDue} />
          </>
        ) : (
          <Pressable onPress={() => setShowNote(true)}>
            <Text style={s.link}>+ Add a note or due date</Text>
          </Pressable>
        )}
      </View>

      {tasks.length > 0 && (
        <View style={s.toolbar}>
          <Pressable style={s.row} onPress={() => setSelected(allSelected ? [] : tasks.map((t) => t.id))}>
            <Checkbox checked={allSelected} />
            <Text style={s.toolbarText}>Select all</Text>
          </Pressable>
          {selected.length > 0 && <Text style={s.muted}>{selected.length} selected</Text>}
        </View>
      )}

      <FlatList
        data={tasks}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Empty text="Nothing pending. Add your first work item above." />}
        renderItem={({ item }) => {
          const on = selected.includes(item.id);
          return (
            <Pressable style={[s.card, on && { borderColor: C.primary, backgroundColor: '#EAF1FE' }]} onPress={() => toggle(item.id)}>
              <Checkbox checked={on} />
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{item.title}</Text>
                {!!item.note && <Text style={s.note}>📝 {item.note}</Text>}
                <DueTag due={item.due} />
                <Text style={s.date}>Added {fmt(item.createdAt)}</Text>
              </View>
              <Pressable hitSlop={10} onPress={() => setEditing(item)}>
                <Text style={s.edit}>Edit</Text>
              </Pressable>
            </Pressable>
          );
        }}
      />

      {selected.length > 0 && (
        <View style={s.actionBar}>
          <Pressable style={[s.actionBtn, s.ghostBtn]} onPress={confirmDelete}>
            <Text style={[s.actionText, { color: C.bad }]}>Delete</Text>
          </Pressable>
          <Pressable style={[s.actionBtn, { backgroundColor: C.good, flex: 2 }]} onPress={() => setDoneModal(true)}>
            <Text style={s.actionText}>Mark {selected.length} as done</Text>
          </Pressable>
        </View>
      )}

      <CompleteModal
        visible={doneModal}
        count={selected.length}
        onCancel={() => setDoneModal(false)}
        onConfirm={(comment) => {
          onComplete(selected, comment);
          setSelected([]);
          setDoneModal(false);
        }}
      />
      <EditModal
        task={editing}
        onCancel={() => setEditing(null)}
        onSave={(patch) => { onUpdate(editing.id, patch); setEditing(null); }}
      />
    </KeyboardAvoidingView>
  );
}

function CompleteModal({ visible, count, onCancel, onConfirm }) {
  const [comment, setComment] = useState('');
  useEffect(() => { if (visible) setComment(''); }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={s.modalWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>Complete {count} item{count > 1 ? 's' : ''}</Text>
          <Text style={s.muted}>
            Add a completion comment (optional){count > 1 ? ' — it is saved on every selected item.' : '.'}
          </Text>
          <TextInput
            style={[s.input, s.noteInput, { marginTop: 12 }]}
            placeholder="e.g. Fixed and verified in DEV"
            placeholderTextColor={C.sub}
            value={comment}
            onChangeText={setComment}
            multiline
            autoFocus
          />
          <View style={[s.row, { marginTop: 16, gap: 10 }]}>
            <Pressable style={[s.actionBtn, s.ghostBtn]} onPress={onCancel}>
              <Text style={[s.actionText, { color: C.text }]}>Cancel</Text>
            </Pressable>
            <Pressable style={[s.actionBtn, { backgroundColor: C.good, flex: 2 }]} onPress={() => onConfirm(comment.trim())}>
              <Text style={s.actionText}>Mark as done</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function EditModal({ task, onCancel, onSave }) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [due, setDue] = useState('');
  useEffect(() => {
    if (task) { setTitle(task.title); setNote(task.note || ''); setDue(task.due || ''); }
  }, [task]);
  return (
    <Modal visible={!!task} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={s.modalWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>Edit work</Text>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="Work" placeholderTextColor={C.sub} />
          <TextInput
            style={[s.input, s.noteInput]}
            value={note}
            onChangeText={setNote}
            placeholder="Note (optional)"
            placeholderTextColor={C.sub}
            multiline
          />
          <DuePicker value={due} onChange={setDue} />
          <View style={[s.row, { marginTop: 16, gap: 10 }]}>
            <Pressable style={[s.actionBtn, s.ghostBtn]} onPress={onCancel}>
              <Text style={[s.actionText, { color: C.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[s.actionBtn, { backgroundColor: C.primary, flex: 2 }, !title.trim() && { opacity: 0.4 }]}
              onPress={() => title.trim() && onSave({ title: title.trim(), note: note.trim(), due })}
            >
              <Text style={s.actionText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Completed({ tasks, onReopen, onDelete }) {
  const ask = (item) =>
    Alert.alert(item.title, 'What do you want to do?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Move back to Pending', onPress: () => onReopen(item.id) },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete([item.id]) },
    ]);
  const clearAll = () =>
    Alert.alert('Clear completed', 'Delete all completed work?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: () => onDelete(tasks.map((t) => t.id)) },
    ]);

  return (
    <FlatList
      data={tasks}
      keyExtractor={(t) => t.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
      ListHeaderComponent={
        tasks.length > 0 ? (
          <View style={[s.toolbar, { paddingHorizontal: 0, paddingTop: 0 }]}>
            <Text style={s.muted}>Tap an item to undo or delete</Text>
            <Pressable onPress={clearAll}>
              <Text style={[s.link, { color: C.bad, marginTop: 0 }]}>Clear all</Text>
            </Pressable>
          </View>
        ) : null
      }
      ListEmptyComponent={<Empty text="No completed work yet. Select items on Pending and mark them done." />}
      renderItem={({ item }) => (
        <Pressable style={s.card} onPress={() => ask(item)}>
          <Checkbox checked color={C.good} />
          <View style={{ flex: 1 }}>
            <Text style={[s.cardTitle, s.strike]}>{item.title}</Text>
            {!!item.note && <Text style={s.note}>📝 {item.note}</Text>}
            {!!item.comment && (
              <View style={s.commentBox}>
                <Text style={s.commentLabel}>Completion comment</Text>
                <Text style={s.commentText}>{item.comment}</Text>
              </View>
            )}
            <Text style={s.date}>Done {fmt(item.completedAt)}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}

export function Empty({ text }) {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <Text style={{ color: C.sub, textAlign: 'center', fontSize: 15, lineHeight: 22 }}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  title: { fontSize: 28, fontWeight: '900', color: C.text, marginBottom: 10 },
  segment: { flexDirection: 'row', backgroundColor: C.track, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  segBtnOn: { backgroundColor: '#fff' },
  segText: { fontSize: 14, fontWeight: '700', color: C.sub },
  segTextOn: { color: C.primary },
  row: { flexDirection: 'row', alignItems: 'center' },
  muted: { color: C.sub, fontSize: 13 },

  addCard: { backgroundColor: C.card, marginHorizontal: 16, marginTop: 10, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.border },
  input: { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.text },
  noteInput: { marginTop: 10, minHeight: 64, textAlignVertical: 'top' },
  addBtn: { marginLeft: 8, backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 11 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  link: { color: C.primary, fontWeight: '700', marginTop: 10, fontSize: 14 },

  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  toolbarText: { marginLeft: 10, color: C.text, fontWeight: '600' },

  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.text },
  strike: { textDecorationLine: 'line-through', color: C.sub },
  note: { marginTop: 4, fontSize: 14, color: '#374151' },
  date: { marginTop: 6, fontSize: 12, color: C.sub },
  edit: { color: C.primary, fontWeight: '700', fontSize: 14 },
  dueTag: { alignSelf: 'flex-start', marginTop: 6, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  dueText: { fontSize: 12, fontWeight: '700' },

  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: '#9CA3AF', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tick: { color: '#fff', fontWeight: '800', fontSize: 14, lineHeight: 16 },

  commentBox: { marginTop: 8, backgroundColor: '#E3F6EC', borderRadius: 10, padding: 10 },
  commentLabel: { fontSize: 11, fontWeight: '800', color: C.good, textTransform: 'uppercase', letterSpacing: 0.5 },
  commentText: { marginTop: 2, fontSize: 14, color: C.text },

  actionBar: { flexDirection: 'row', gap: 10, padding: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border },
  actionBtn: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  ghostBtn: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  modalWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: C.text, marginBottom: 6 },
});

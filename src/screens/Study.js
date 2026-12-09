// Study: RAS Pre & EO/RO syllabus checklists, plus a reading corner
// (Sujas and other free official publications, opened in the in-app reader).
import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, Alert, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { C, ProgressBar } from '../ui';
import { EXAMS, examTopicIds } from '../syllabus';
import Reader, { openDoc } from './Reader';

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const SOURCES = [
  {
    group: 'Rajasthan',
    items: [
      { title: 'Sujas & DIPR publications (official)', url: 'https://dipr.rajasthan.gov.in/home', note: 'Sujas magazine, e-bulletin, Zila Darshan booklets' },
      { title: 'Sujas archive — month-wise PDFs', url: 'https://rajras.in/tag/sujas/', note: 'RajRAS page linking to the DIPR-hosted PDFs (not a govt site)' },
      { title: 'Rajasthan Economic Review', url: 'https://statistics.rajasthan.gov.in/', note: 'Directorate of Economics & Statistics' },
      { title: 'Rajasthan Budget documents', url: 'https://finance.rajasthan.gov.in/', note: 'Finance Department' },
    ],
  },
  {
    group: 'RPSC',
    items: [
      { title: 'RPSC website', url: 'https://rpsc.rajasthan.gov.in/', note: 'Syllabus, previous papers, answer keys, notices' },
    ],
  },
  {
    group: 'National',
    items: [
      { title: 'Yojana & Kurukshetra', url: 'https://publicationsdivision.nic.in/', note: 'Publications Division journals (Hindi & English)' },
      { title: 'PIB — press releases', url: 'https://pib.gov.in/', note: 'Official central govt news' },
    ],
  },
];

function Checkbox({ checked }) {
  return (
    <View style={[s.box, checked && { backgroundColor: C.good, borderColor: C.good }]}>
      {checked && <Text style={s.tick}>✓</Text>}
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

export default function Study({ study, onChange }) {
  const [view, setView] = useState('ras');
  const [doc, setDoc] = useState(null);
  const exam = EXAMS.find((e) => e.key === view);
  const open = (d) => openDoc(d, setDoc);

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Text style={s.title}>Study</Text>
        <View style={s.segment}>
          {EXAMS.map((e) => (
            <SegBtn key={e.key} label={e.name} active={view === e.key} onPress={() => setView(e.key)} />
          ))}
          <SegBtn label="📚 Read" active={view === 'read'} onPress={() => setView('read')} />
        </View>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {exam ? (
          <Checklist key={exam.key} exam={exam} study={study} onChange={onChange} onOpen={open} />
        ) : (
          <ReadCorner study={study} onChange={onChange} onOpen={open} />
        )}
      </KeyboardAvoidingView>
      <Reader doc={doc} onClose={() => setDoc(null)} />
    </View>
  );
}

// ---------------- Checklist ----------------
function Checklist({ exam, study, onChange, onOpen }) {
  const [open, setOpen] = useState({});
  const done = study.done;
  const custom = study.custom;

  const ids = useMemo(() => examTopicIds(exam, custom), [exam, custom]);
  const doneCount = ids.filter((id) => done[id]).length;

  const toggle = (id) => {
    const next = { ...done };
    if (next[id]) delete next[id];
    else next[id] = Date.now();
    onChange({ ...study, done: next });
  };
  const setMany = (topicIds, value) => {
    const next = { ...done };
    topicIds.forEach((id) => (value ? (next[id] = next[id] || Date.now()) : delete next[id]));
    onChange({ ...study, done: next });
  };
  const addCustom = (subKey, text) => {
    const list = custom[subKey] || [];
    onChange({ ...study, custom: { ...custom, [subKey]: [...list, { id: 'c_' + newId(), t: text }] } });
  };
  const removeCustom = (subKey, topic) =>
    Alert.alert('Delete topic', `Delete "${topic.t}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => {
          const next = { ...done };
          delete next[topic.id];
          onChange({ ...study, done: next, custom: { ...custom, [subKey]: (custom[subKey] || []).filter((x) => x.id !== topic.id) } });
        },
      },
    ]);
  const reset = () =>
    Alert.alert(
      `Reset ${exam.name}`,
      'Untick every topic in this exam? Topics shared with the other exam get unticked there too.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: () => setMany(ids, false) },
      ]
    );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
      <View style={s.card}>
        <View style={s.rowBetween}>
          <Text style={s.big}>{ids.length ? Math.round((doneCount / ids.length) * 100) : 0}%</Text>
          <Text style={s.muted}>{doneCount} of {ids.length} topics done</Text>
        </View>
        <ProgressBar value={ids.length ? doneCount / ids.length : 0} color={C.good} />
        <Text style={[s.muted, { marginTop: 10 }]}>{exam.info}</Text>
        {!!exam.caution && <Text style={s.caution}>⚠️ {exam.caution}</Text>}
        <Pressable onPress={() => onOpen({ title: 'RPSC', url: exam.syllabusUrl })}>
          <Text style={s.link}>Official syllabus on RPSC website ↗</Text>
        </Pressable>
      </View>

      {exam.subjects.map((sub) => {
        const subKey = `${exam.key}:${sub.id}`;
        const topics = [...sub.topics, ...(custom[subKey] || []).map((t) => ({ ...t, custom: true }))];
        const n = topics.filter((t) => done[t.id]).length;
        const isOpen = !!open[sub.id];
        const all = n === topics.length && topics.length > 0;
        return (
          <View key={sub.id} style={s.card}>
            <Pressable onPress={() => setOpen((o) => ({ ...o, [sub.id]: !o[sub.id] }))}>
              <View style={s.rowBetween}>
                <Text style={s.subName}>
                  {sub.icon} {sub.name}
                  {sub.note ? <Text style={s.note}>  {sub.note}</Text> : null}
                </Text>
                <Text style={s.chev}>{isOpen ? '▲' : '▼'}</Text>
              </View>
              <View style={[s.rowBetween, { marginTop: 8 }]}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <ProgressBar value={topics.length ? n / topics.length : 0} color={all ? C.good : C.primary} />
                </View>
                <Text style={[s.muted, all && { color: C.good, fontWeight: '800' }]}>{n}/{topics.length}</Text>
              </View>
            </Pressable>
            {isOpen && (
              <View style={{ marginTop: 10 }}>
                <Pressable onPress={() => setMany(topics.map((t) => t.id), !all)}>
                  <Text style={[s.link, { marginTop: 0, marginBottom: 6 }]}>{all ? 'Untick all' : 'Tick all'}</Text>
                </Pressable>
                {topics.map((t) => (
                  <Pressable
                    key={t.id}
                    style={s.topic}
                    onPress={() => toggle(t.id)}
                    onLongPress={t.custom ? () => removeCustom(subKey, t) : undefined}
                  >
                    <Checkbox checked={!!done[t.id]} />
                    <Text style={[s.topicText, done[t.id] && s.strike]}>
                      {t.t}
                      {t.custom ? <Text style={s.note}>  (mine)</Text> : null}
                    </Text>
                  </Pressable>
                ))}
                <AddTopic onAdd={(text) => addCustom(subKey, text)} />
              </View>
            )}
          </View>
        );
      })}

      <Text style={[s.muted, { textAlign: 'center', marginTop: 4 }]}>
        Topics in both exams tick together. Long-press your own topic to delete it.
      </Text>
      <Pressable onPress={reset}>
        <Text style={[s.link, { color: C.bad, textAlign: 'center' }]}>Reset {exam.name} ticks</Text>
      </Pressable>
    </ScrollView>
  );
}

function AddTopic({ onAdd }) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (!t) return;
    onAdd(t);
    setText('');
  };
  return (
    <View style={[s.row, { marginTop: 8 }]}>
      <TextInput
        style={[s.input, { flex: 1 }]}
        value={text}
        onChangeText={setText}
        placeholder="Add your own topic"
        placeholderTextColor="#9AA3B8"
        onSubmitEditing={add}
        returnKeyType="done"
      />
      <Pressable style={s.addBtn} onPress={add}>
        <Text style={s.addBtnText}>Add</Text>
      </Pressable>
    </View>
  );
}

// ---------------- Reading corner ----------------
function ReadCorner({ study, onChange, onOpen }) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const pdfs = study.pdfs;

  const save = () => {
    let u = url.trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    const t = title.trim() || u.split('/').pop() || 'Document';
    onChange({ ...study, pdfs: [{ id: newId(), title: t, url: u, addedAt: new Date().toISOString() }, ...pdfs] });
    setTitle('');
    setUrl('');
  };
  const remove = (p) =>
    Alert.alert('Remove', `Remove "${p.title}" from your list?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => onChange({ ...study, pdfs: pdfs.filter((x) => x.id !== p.id) }) },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
      <View style={[s.card, { backgroundColor: '#FFF6E8', borderColor: '#F4D9A8' }]}>
        <Text style={s.subName}>📰 Sujas Rajasthan</Text>
        <Text style={[s.muted, { marginTop: 4 }]}>
          DIPR's monthly magazine (Hindi). Open an issue, then tap "Save" below with its PDF link to keep it here.
        </Text>
        <Pressable onPress={() => onOpen(SOURCES[0].items[0])}>
          <Text style={s.link}>Open DIPR Sujas (official) →</Text>
        </Pressable>
        <Pressable onPress={() => onOpen(SOURCES[0].items[1])}>
          <Text style={s.link}>Month-wise Sujas PDFs →</Text>
        </Pressable>
      </View>

      <View style={s.card}>
        <Text style={s.subName}>⭐ My PDFs</Text>
        <Text style={[s.muted, { marginTop: 4, marginBottom: 8 }]}>
          Save any PDF or page link (Sujas issue, RPSC paper, Yojana…). Tip: in the reader, tap "Open ↗", long-press the PDF link and copy it.
        </Text>
        <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="Name, e.g. Sujas Nov 2026" placeholderTextColor="#9AA3B8" />
        <View style={[s.row, { marginTop: 8 }]}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            value={url}
            onChangeText={setUrl}
            placeholder="https://…pdf"
            placeholderTextColor="#9AA3B8"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Pressable style={s.addBtn} onPress={save}>
            <Text style={s.addBtnText}>Save</Text>
          </Pressable>
        </View>
        {pdfs.length === 0 && <Text style={[s.muted, { marginTop: 10 }]}>Nothing saved yet.</Text>}
        {pdfs.map((p) => (
          <Pressable key={p.id} style={s.docRow} onPress={() => onOpen(p)} onLongPress={() => remove(p)}>
            <Text style={{ fontSize: 20 }}>{/\.pdf/i.test(p.url) ? '📄' : '🌐'}</Text>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={s.docTitle} numberOfLines={2}>{p.title}</Text>
              <Text style={s.note} numberOfLines={1}>{p.url}</Text>
            </View>
          </Pressable>
        ))}
        {pdfs.length > 0 && <Text style={[s.note, { marginTop: 6 }]}>Long-press to remove.</Text>}
      </View>

      {SOURCES.map((g) => (
        <View key={g.group} style={s.card}>
          <Text style={s.subName}>{g.group}</Text>
          {g.items.map((it) => (
            <Pressable key={it.url} style={s.docRow} onPress={() => onOpen(it)}>
              <View style={{ flex: 1 }}>
                <Text style={s.docTitle}>{it.title}</Text>
                <Text style={s.note}>{it.note}</Text>
              </View>
              <Text style={s.chev}>›</Text>
            </Pressable>
          ))}
        </View>
      ))}
      <Text style={[s.muted, { textAlign: 'center' }]}>All sources are free. Pages open inside the app.</Text>
    </ScrollView>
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
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  big: { fontSize: 30, fontWeight: '900', color: C.good, marginBottom: 6 },
  muted: { color: C.sub, fontSize: 13 },
  caution: { marginTop: 8, color: C.warn, fontSize: 13, fontWeight: '600' },
  link: { color: C.primary, fontWeight: '700', marginTop: 10, fontSize: 14 },
  subName: { flex: 1, fontSize: 16, fontWeight: '800', color: C.text },
  note: { fontSize: 12, color: C.sub, fontWeight: '600' },
  chev: { color: C.sub, fontSize: 14, marginLeft: 8 },
  topic: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.track },
  topicText: { flex: 1, fontSize: 15, color: C.text, lineHeight: 21 },
  strike: { textDecorationLine: 'line-through', color: C.sub },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#9CA3AF', alignItems: 'center', justifyContent: 'center', marginTop: 0 },
  tick: { color: '#fff', fontWeight: '800', fontSize: 13, lineHeight: 15 },
  input: { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.text },
  addBtn: { marginLeft: 8, backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  docRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.track, marginTop: 4 },
  docTitle: { fontSize: 15, fontWeight: '700', color: C.text },
});

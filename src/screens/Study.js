// Study: RAS Pre & EO/RO syllabus checklists, plus a reading corner
// (Sujas and other free official publications, opened in the in-app reader).
import React, { useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, Alert, KeyboardAvoidingView, Platform, StyleSheet,
  Modal, ActivityIndicator, Linking,
} from 'react-native';
import { C, ProgressBar } from '../ui';
import { EXAMS, examTopicIds } from '../syllabus';
import Reader, { openDoc, WebViewComponent as WebView } from './Reader';
import PdfViewer from './PdfViewer';
import { SUJAS_URL, isPdfUrl, downloadPdf, deletePdf, pdfFile, titleFromUrl } from '../pdfStore';

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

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
          <SegBtn label="📚 GK" active={view === 'read'} onPress={() => setView('read')} />
        </View>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {exam ? (
          <Checklist key={exam.key} exam={exam} study={study} onChange={onChange} onOpen={open} />
        ) : (
          <ReadCorner study={study} onChange={onChange} />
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
        const items = [...sub.topics, ...(custom[subKey] || []).map((t) => ({ ...t, custom: true }))];
        const topics = items.filter((t) => t.id);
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
                {items.map((t, i) => t.h ? (
                  <Text key={`h${i}`} style={s.subHead}>{t.h}</Text>
                ) : (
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

// ---------------- Read: Sujas page from DIPR ----------------
const GK_SOURCES = [
  { key: 'sujas', label: '📰 Sujas', url: SUJAS_URL },
  { key: 'rasonly', label: '🗞️ RASOnly', url: 'https://rasonly.com/current-affairs/rajasthan' },
  { key: 'springboard', label: '📘 Springboard', url: 'https://springboardindia.org/content/monthly-magazine' },
  { key: 'utkarsh', label: '📗 Utkarsh', url: 'https://utkarsh.com/exams/rpsc-ras/rpsc-ras-current-affairs/ras-exam-daily-current-affairs-pdf-download-english-hindi' },
];

function ReadCorner({ study, onChange }) {
  const [srcKey, setSrcKey] = useState('sujas');
  const source = GK_SOURCES.find((x) => x.key === srcKey);
  const web = useRef(null);
  const [canBack, setCanBack] = useState(false);
  const [busy, setBusy] = useState('');
  const [pdf, setPdf] = useState(null);
  const [showDl, setShowDl] = useState(false);
  const pdfs = study.pdfs.filter((p) => p.name);

  const openPdf = async (url) => {
    const have = pdfs.find((p) => p.url === url && pdfFile(p.name).exists);
    if (have) { setPdf(have); return; }
    setBusy('Downloading PDF…');
    try {
      const name = await downloadPdf(url);
      const entry = { id: newId(), title: titleFromUrl(url), url, name, addedAt: new Date().toISOString() };
      onChange({ ...study, pdfs: [entry, ...study.pdfs.filter((p) => p.url !== url)] });
      setPdf(entry);
    } catch (e) {
      Alert.alert('Download failed', 'Could not download this PDF. Check your internet and try again.');
    } finally {
      setBusy('');
    }
  };

  const remove = (p) =>
    Alert.alert('Delete download', `Delete "${p.title}" from your phone?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => { deletePdf(p.name); onChange({ ...study, pdfs: study.pdfs.filter((x) => x.id !== p.id) }); },
      },
    ]);

  if (!WebView) {
    return (
      <View style={{ padding: 16 }}>
        <View style={s.card}>
          <Text style={s.subName}>📚 GK</Text>
          <Text style={[s.muted, { marginTop: 6 }]}>Reading inside the app needs the latest app version (1.2.0). For now these open in your browser.</Text>
          {GK_SOURCES.map((x) => (
            <Pressable key={x.key} onPress={() => Linking.openURL(x.url)}><Text style={s.link}>{x.label} ↗</Text></Pressable>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, marginTop: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.chips}>
        {GK_SOURCES.map((x) => (
          <Pressable
            key={x.key}
            style={[s.chip, srcKey === x.key && s.chipOn]}
            onPress={() => { setSrcKey(x.key); setCanBack(false); }}
          >
            <Text style={[s.chipText, srcKey === x.key && s.chipTextOn]}>{x.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={s.webBar}>
        <Pressable disabled={!canBack} onPress={() => web.current?.goBack()} hitSlop={8}>
          <Text style={[s.webBtn, !canBack && { color: '#C4C9D4' }]}>‹ Back</Text>
        </Pressable>
        <Pressable onPress={() => web.current?.reload()} hitSlop={8}><Text style={s.webBtn}>↻</Text></Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setShowDl(true)} hitSlop={8}>
          <Text style={s.webBtn}>⬇ Downloads ({pdfs.length})</Text>
        </Pressable>
      </View>
      <WebView
        ref={web}
        key={source.key}
        source={{ uri: source.url }}
        style={{ flex: 1 }}
        onNavigationStateChange={(n) => setCanBack(n.canGoBack)}
        onShouldStartLoadWithRequest={(req) => {
          if (isPdfUrl(req.url)) { openPdf(req.url); return false; }
          return true;
        }}
        onFileDownload={({ nativeEvent }) => nativeEvent.downloadUrl && openPdf(nativeEvent.downloadUrl)}
        setSupportMultipleWindows={false}
        startInLoadingState
      />
      {!!busy && (
        <View style={s.busy}>
          <ActivityIndicator color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', marginLeft: 10 }}>{busy}</Text>
        </View>
      )}

      <Modal visible={showDl} animationType="slide" transparent onRequestClose={() => setShowDl(false)}>
        <View style={s.sheetWrap}>
          <View style={s.sheet}>
            <View style={s.rowBetween}>
              <Text style={s.subName}>⬇ Downloaded PDFs</Text>
              <Pressable onPress={() => setShowDl(false)} hitSlop={10}><Text style={s.webBtn}>Done</Text></Pressable>
            </View>
            <ScrollView style={{ marginTop: 8 }}>
              {pdfs.length === 0 && <Text style={[s.muted, { marginTop: 10 }]}>Nothing yet. Tap a PDF on any GK page — it downloads and opens here, and works offline later.</Text>}
              {pdfs.map((p) => (
                <Pressable key={p.id} style={s.docRow} onPress={() => { setShowDl(false); setPdf(p); }} onLongPress={() => remove(p)}>
                  <Text style={{ fontSize: 20 }}>📄</Text>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={s.docTitle} numberOfLines={2}>{p.title}</Text>
                    <Text style={s.note}>{new Date(p.addedAt).toLocaleDateString('en-IN')}</Text>
                  </View>
                </Pressable>
              ))}
              {pdfs.length > 0 && <Text style={[s.note, { marginTop: 8 }]}>Long-press to delete.</Text>}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <PdfViewer doc={pdf} onClose={() => setPdf(null)} />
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
  subHead: { marginTop: 12, marginBottom: 2, fontSize: 12, fontWeight: '800', color: C.primary, textTransform: 'uppercase', letterSpacing: 0.6 },
  topicText: { flex: 1, fontSize: 15, color: C.text, lineHeight: 21 },
  strike: { textDecorationLine: 'line-through', color: C.sub },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#9CA3AF', alignItems: 'center', justifyContent: 'center', marginTop: 0 },
  tick: { color: '#fff', fontWeight: '800', fontSize: 13, lineHeight: 15 },
  input: { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.text },
  addBtn: { marginLeft: 8, backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  docRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.track, marginTop: 4 },
  docTitle: { fontSize: 15, fontWeight: '700', color: C.text },
  chips: { paddingHorizontal: 12, paddingVertical: 6, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: C.track },
  chipOn: { backgroundColor: C.primary },
  chipText: { fontSize: 14, fontWeight: '700', color: C.sub },
  chipTextOn: { color: '#fff' },
  webBar: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  webBtn: { color: C.primary, fontWeight: '700', fontSize: 15 },
  busy: { position: 'absolute', left: 24, right: 24, bottom: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(17,24,39,0.9)', borderRadius: 12, paddingVertical: 14 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, maxHeight: '70%', paddingBottom: 34 },
});

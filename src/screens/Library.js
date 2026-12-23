// PDFs tab: upload your own PDFs, see reading progress, and reopen each one where you left off.
import React, { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Alert, Modal, StyleSheet } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { C, ProgressBar } from '../ui';
import PdfViewer from './PdfViewer';
import { canReadInApp } from './Reader';
import { importPdf, deletePdf, pdfFile } from '../pdfStore';

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export default function Library({ library, onChange }) {
  const [open, setOpen] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [newName, setNewName] = useState('');
  const latest = useRef(library);
  latest.current = library;

  const upload = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      const name = importPdf(a.uri);
      const title = (a.name || 'Document').replace(/\.pdf$/i, '');
      onChange([{ id: newId(), title, name, page: 1, pages: 0, addedAt: new Date().toISOString(), openedAt: null }, ...library]);
    } catch (e) {
      Alert.alert('Upload failed', String(e.message || e));
    }
  };

  const openDoc = (d) => {
    if (!pdfFile(d.name).exists) {
      Alert.alert('File missing', 'This PDF is no longer on the phone. Remove it from the list?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => onChange(library.filter((x) => x.id !== d.id)) },
      ]);
      return;
    }
    if (!canReadInApp) {
      Alert.alert('Update needed', 'Reading PDFs inside the app needs the latest app version (1.2.0 or newer).');
      return;
    }
    const opened = { ...d, openedAt: new Date().toISOString() };
    onChange(library.map((x) => (x.id === d.id ? opened : x)));
    setOpen(opened);
  };

  // Called by the reader as you scroll; saves the page so the PDF reopens there.
  const savePage = (id, page, pages) => {
    const list = latest.current;
    const cur = list.find((x) => x.id === id);
    if (!cur || (cur.page === page && (!pages || cur.pages === pages))) return;
    onChange(list.map((x) => (x.id === id ? { ...x, page, pages: pages || x.pages } : x)));
  };

  const actions = (d) =>
    Alert.alert(d.title, undefined, [
      { text: 'Rename', onPress: () => { setNewName(d.title); setRenaming(d); } },
      { text: 'Start from page 1', onPress: () => onChange(library.map((x) => (x.id === d.id ? { ...x, page: 1 } : x))) },
      {
        text: 'Delete', style: 'destructive',
        onPress: () =>
          Alert.alert('Delete PDF', `Delete "${d.title}" from the app?`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => { deletePdf(d.name); onChange(library.filter((x) => x.id !== d.id)); } },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const saveName = () => {
    const t = newName.trim();
    if (t && renaming) onChange(library.map((x) => (x.id === renaming.id ? { ...x, title: t } : x)));
    setRenaming(null);
  };

  const sorted = [...library].sort((a, b) => (b.openedAt || b.addedAt).localeCompare(a.openedAt || a.addedAt));

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Text style={s.title}>PDFs</Text>
        <Pressable style={s.uploadBtn} onPress={upload}>
          <Text style={s.uploadText}>＋ Upload PDF</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 30 }}>
        {sorted.length === 0 && (
          <View style={s.card}>
            <Text style={s.empty}>📄 No PDFs yet</Text>
            <Text style={s.muted}>
              Tap "Upload PDF" to add one from Files, Downloads or WhatsApp. Each PDF opens on the page you last read, with find and page numbers.
            </Text>
          </View>
        )}
        {sorted.map((d) => {
          const pct = d.pages ? d.page / d.pages : 0;
          return (
            <Pressable key={d.id} style={s.card} onPress={() => openDoc(d)} onLongPress={() => actions(d)}>
              <View style={s.row}>
                <Text style={{ fontSize: 28 }}>📕</Text>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={s.docTitle} numberOfLines={2}>{d.title}</Text>
                  <Text style={s.muted}>
                    {d.pages ? `Page ${d.page} / ${d.pages}` : d.page > 1 ? `Page ${d.page}` : 'Not opened yet'}
                    {d.openedAt ? `  ·  ${new Date(d.openedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
                  </Text>
                </View>
                <Pressable onPress={() => actions(d)} hitSlop={10}><Text style={s.more}>⋯</Text></Pressable>
              </View>
              {!!d.pages && <View style={{ marginTop: 10 }}><ProgressBar value={pct} color={C.primary} /></View>}
            </Pressable>
          );
        })}
        {sorted.length > 0 && <Text style={[s.muted, { textAlign: 'center' }]}>Long-press or ⋯ to rename, restart or delete.</Text>}
      </ScrollView>

      <Modal visible={!!renaming} transparent animationType="fade" onRequestClose={() => setRenaming(null)}>
        <View style={s.dim}>
          <View style={s.dialog}>
            <Text style={s.docTitle}>Rename</Text>
            <TextInput style={s.input} value={newName} onChangeText={setNewName} autoFocus onSubmitEditing={saveName} />
            <View style={[s.row, { justifyContent: 'flex-end', gap: 20, marginTop: 14 }]}>
              <Pressable onPress={() => setRenaming(null)}><Text style={s.link}>Cancel</Text></Pressable>
              <Pressable onPress={saveName}><Text style={[s.link, { fontWeight: '800' }]}>Save</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {open && (
        <PdfViewer
          doc={open}
          startPage={open.page || 1}
          onPage={(page, pages) => savePage(open.id, page, pages)}
          onClose={() => setOpen(null)}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  title: { fontSize: 28, fontWeight: '900', color: C.text },
  uploadBtn: { backgroundColor: C.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  uploadText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  row: { flexDirection: 'row', alignItems: 'center' },
  docTitle: { fontSize: 16, fontWeight: '800', color: C.text },
  muted: { color: C.sub, fontSize: 13, marginTop: 3 },
  empty: { fontSize: 18, fontWeight: '800', color: C.text, marginBottom: 6 },
  more: { fontSize: 22, color: C.sub, paddingHorizontal: 6 },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: C.card, borderRadius: 16, padding: 18 },
  input: { marginTop: 12, backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.text },
  link: { color: C.primary, fontSize: 16, fontWeight: '600' },
});

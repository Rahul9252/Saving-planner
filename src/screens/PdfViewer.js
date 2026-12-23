// Full-screen PDF reader for files stored in the app: zoom (−/+ or pinch), page counter with
// jump-to-page, find-in-text, and save/share. Can open at a given page and report the page read.
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal, View, Text, TextInput, Pressable, ActivityIndicator, Linking, Platform, StyleSheet, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { C } from '../ui';
import { WebViewComponent as WebView } from './Reader';
import { viewerFor, pdfFile } from '../pdfStore';

export default function PdfViewer({ doc, onClose, startPage = 1, onPage }) {
  const ref = useRef(null);
  const [src, setSrc] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [nativeMode, setNativeMode] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(null); // { count, idx } or 'busy'
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpText, setJumpText] = useState('');

  useEffect(() => {
    if (!doc) return;
    setZoom(1); setPages(0); setPage(startPage || 1); setError(''); setNativeMode(false); setSrc(null);
    setFindOpen(false); setQuery(''); setFound(null); setJumpOpen(false);
    viewerFor(doc.name, startPage || 1).then(setSrc).catch((e) => setError(String(e.message || e)));
  }, [doc]);

  // Report the total once it's known, so the library can show "page / total".
  useEffect(() => {
    if (pages && onPage) onPage(page, pages);
  }, [pages]);

  if (!doc || !WebView) return null;
  const file = pdfFile(doc.name);
  const js = (code) => ref.current?.injectJavaScript(`${code}; true;`);

  const changeZoom = (z) => {
    const next = Math.max(0.5, Math.min(4, Math.round(z * 100) / 100));
    setZoom(next);
    js(`window.setZoom && window.setZoom(${next})`);
  };

  const onMessage = (e) => {
    let m;
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.type === 'loaded') setPages(m.pages);
    else if (m.type === 'page') {
      setPage(m.page);
      onPage && onPage(m.page);
    } else if (m.type === 'zoom') setZoom(m.zoom);
    else if (m.type === 'find') setFound({ count: m.count, idx: m.idx });
    else if (m.type === 'error') {
      // iPhone can show the PDF itself (pinch to zoom); Android can't, so offer other ways.
      if (Platform.OS === 'ios') setNativeMode(true);
      else setError(m.message);
    }
  };

  const runFind = () => {
    const q = query.trim();
    if (!q) return;
    setFound('busy');
    js(`window.findText && window.findText(${JSON.stringify(q)})`);
  };
  const closeFind = () => {
    setFindOpen(false); setQuery(''); setFound(null);
    js('window.findClear && window.findClear()');
  };
  const jump = () => {
    const n = parseInt(jumpText, 10);
    if (n >= 1 && (!pages || n <= pages)) js(`window.goPage(${n})`);
    setJumpOpen(false); setJumpText('');
  };

  const share = async () => {
    try {
      await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: doc.title });
    } catch (e) {
      Alert.alert('Could not share', String(e.message || e));
    }
  };

  const fileProps = {
    originWhitelist: ['*'],
    allowFileAccess: true,
    allowFileAccessFromFileURLs: true,
    allowUniversalAccessFromFileURLs: true,
    allowingReadAccessToURL: src?.dirUri,
  };
  const ready = !nativeMode && !error;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#fff' }}>
        <View style={s.bar}>
          <Pressable onPress={onClose} hitSlop={10}><Text style={s.btn}>✕</Text></Pressable>
          <Text numberOfLines={1} style={s.title}>{doc.title}</Text>
          {ready && (
            <Pressable onPress={() => (findOpen ? closeFind() : setFindOpen(true))} hitSlop={10} style={{ marginRight: 16 }}>
              <Text style={s.btn}>🔍</Text>
            </Pressable>
          )}
          <Pressable onPress={share} hitSlop={10}><Text style={s.btn}>Save ⤴</Text></Pressable>
        </View>

        {findOpen && ready && (
          <View style={s.findBar}>
            <TextInput
              style={s.findInput}
              value={query}
              onChangeText={(v) => { setQuery(v); setFound(null); }}
              placeholder="Find in PDF"
              placeholderTextColor="#9AA3B8"
              autoFocus
              returnKeyType="search"
              onSubmitEditing={runFind}
              autoCorrect={false}
            />
            <Text style={s.findCount}>
              {found === 'busy' ? 'Searching…' : found ? (found.count ? `${found.idx} of ${found.count}` : 'No match') : ''}
            </Text>
            <Pressable style={s.arrow} onPress={() => js('window.findStep(-1)')}><Text style={s.arrowText}>▲</Text></Pressable>
            <Pressable style={s.arrow} onPress={() => js('window.findStep(1)')}><Text style={s.arrowText}>▼</Text></Pressable>
          </View>
        )}

        <View style={{ flex: 1, backgroundColor: '#4b4f56' }}>
          {error ? (
            <View style={s.center}>
              <Text style={s.msg}>Couldn't show this PDF here.{'\n'}{error}</Text>
              <Pressable onPress={share}><Text style={[s.btnLight, { marginTop: 14 }]}>Open in another app ⤴</Text></Pressable>
              {!!doc.url && (
                <Pressable onPress={() => Linking.openURL(doc.url)}>
                  <Text style={[s.btnLight, { marginTop: 14 }]}>Open in browser ↗</Text>
                </Pressable>
              )}
            </View>
          ) : !src ? (
            <ActivityIndicator style={{ marginTop: 60 }} size="large" color="#fff" />
          ) : nativeMode ? (
            <WebView source={{ uri: file.uri }} {...fileProps} />
          ) : (
            <WebView ref={ref} source={{ uri: src.uri }} onMessage={onMessage} {...fileProps} />
          )}
        </View>

        {ready && (
          <View style={s.tools}>
            <Pressable style={s.zBtn} onPress={() => changeZoom(zoom - 0.25)}><Text style={s.zText}>−</Text></Pressable>
            <Pressable onPress={() => changeZoom(1)} style={{ minWidth: 62, alignItems: 'center' }}>
              <Text style={s.zPct}>{Math.round(zoom * 100)}%</Text>
              <Text style={s.zSub}>tap = fit</Text>
            </Pressable>
            <Pressable style={s.zBtn} onPress={() => changeZoom(zoom + 0.25)}><Text style={s.zText}>+</Text></Pressable>
            <View style={{ flex: 1 }} />
            {jumpOpen ? (
              <View style={s.row}>
                <TextInput
                  style={s.jumpInput}
                  value={jumpText}
                  onChangeText={setJumpText}
                  keyboardType="number-pad"
                  placeholder={`1–${pages || ''}`}
                  placeholderTextColor="#9AA3B8"
                  autoFocus
                  onSubmitEditing={jump}
                  returnKeyType="go"
                />
                <Pressable style={[s.zBtn, { width: 44 }]} onPress={jump}><Text style={[s.zText, { fontSize: 15 }]}>Go</Text></Pressable>
              </View>
            ) : (
              <Pressable onPress={() => pages && setJumpOpen(true)} style={s.pageBox}>
                <Text style={s.pageText}>{pages ? `${page} / ${pages}` : 'Loading…'}</Text>
                {!!pages && <Text style={s.zSub}>tap to jump</Text>}
              </Pressable>
            )}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  btn: { color: C.primary, fontWeight: '700', fontSize: 16 },
  btnLight: { color: '#9CC2FF', fontWeight: '700', fontSize: 16 },
  title: { flex: 1, marginHorizontal: 12, fontWeight: '700', color: C.text, fontSize: 15 },
  findBar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  findInput: { flex: 1, backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, color: C.text },
  findCount: { minWidth: 64, textAlign: 'center', color: C.sub, fontWeight: '700', fontSize: 13 },
  arrow: { width: 38, height: 36, borderRadius: 8, backgroundColor: C.track, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: C.primary, fontWeight: '800', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { color: '#fff', fontSize: 15, textAlign: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border, gap: 8 },
  zBtn: { width: 44, height: 40, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  zText: { color: '#fff', fontSize: 24, fontWeight: '800', lineHeight: 28 },
  zPct: { fontSize: 16, fontWeight: '800', color: C.text },
  zSub: { fontSize: 10, color: C.sub },
  pageBox: { alignItems: 'flex-end', paddingHorizontal: 4 },
  pageText: { color: C.text, fontWeight: '800', fontSize: 16 },
  jumpInput: { width: 70, backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, color: C.text, textAlign: 'center' },
});

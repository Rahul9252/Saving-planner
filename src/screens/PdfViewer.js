// Full-screen PDF reader for downloaded files: pinch or −/+ to zoom, page counter, save/share.
import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, Pressable, ActivityIndicator, Linking, Platform, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { C } from '../ui';
import { WebViewComponent as WebView } from './Reader';
import { viewerFor, pdfFile } from '../pdfStore';

export default function PdfViewer({ doc, onClose }) {
  const ref = useRef(null);
  const [src, setSrc] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [nativeMode, setNativeMode] = useState(false);

  useEffect(() => {
    if (!doc) return;
    setZoom(1); setPages(0); setPage(1); setError(''); setNativeMode(false); setSrc(null);
    viewerFor(doc.name).then(setSrc).catch((e) => setError(String(e.message || e)));
  }, [doc]);

  if (!doc || !WebView) return null;
  const file = pdfFile(doc.name);

  const changeZoom = (z) => {
    const next = Math.max(0.5, Math.min(4, Math.round(z * 100) / 100));
    setZoom(next);
    ref.current?.injectJavaScript(`window.setZoom && window.setZoom(${next}); true;`);
  };

  const onMessage = (e) => {
    let m;
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.type === 'loaded') setPages(m.pages);
    else if (m.type === 'page') setPage(m.page);
    else if (m.type === 'zoom') setZoom(m.zoom);
    else if (m.type === 'error') {
      // iPhone can show the PDF itself (pinch to zoom); Android can't, so offer other ways.
      if (Platform.OS === 'ios') setNativeMode(true);
      else setError(m.message);
    }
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

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#fff' }}>
        <View style={s.bar}>
          <Pressable onPress={onClose} hitSlop={10}><Text style={s.btn}>✕</Text></Pressable>
          <Text numberOfLines={1} style={s.title}>{doc.title}</Text>
          <Pressable onPress={share} hitSlop={10}><Text style={s.btn}>Save ⤴</Text></Pressable>
        </View>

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

        {!nativeMode && !error && (
          <View style={s.tools}>
            <Pressable style={s.zBtn} onPress={() => changeZoom(zoom - 0.25)}><Text style={s.zText}>−</Text></Pressable>
            <Pressable onPress={() => changeZoom(1)} style={{ minWidth: 70, alignItems: 'center' }}>
              <Text style={s.zPct}>{Math.round(zoom * 100)}%</Text>
              <Text style={s.zSub}>tap = fit</Text>
            </Pressable>
            <Pressable style={s.zBtn} onPress={() => changeZoom(zoom + 0.25)}><Text style={s.zText}>+</Text></Pressable>
            <Text style={s.pageText}>{pages ? `Page ${page} / ${pages}` : 'Loading…'}</Text>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  btn: { color: C.primary, fontWeight: '700', fontSize: 16 },
  btnLight: { color: '#9CC2FF', fontWeight: '700', fontSize: 16 },
  title: { flex: 1, marginHorizontal: 12, fontWeight: '700', color: C.text, fontSize: 15 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { color: '#fff', fontSize: 15, textAlign: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border, gap: 10 },
  zBtn: { width: 46, height: 40, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  zText: { color: '#fff', fontSize: 24, fontWeight: '800', lineHeight: 28 },
  zPct: { fontSize: 16, fontWeight: '800', color: C.text },
  zSub: { fontSize: 10, color: C.sub },
  pageText: { flex: 1, textAlign: 'right', color: C.sub, fontWeight: '700' },
});

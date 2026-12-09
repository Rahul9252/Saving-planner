// Full-screen in-app viewer for web pages and PDFs.
// Android's WebView can't draw PDFs itself, so PDFs go through Google's viewer there.
import React, { useState } from 'react';
import { Modal, View, Text, Pressable, ActivityIndicator, Linking, Platform, StyleSheet, TurboModuleRegistry } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C } from '../ui';

// APKs built before v1.2.0 don't include the WebView native code; importing it there
// would crash, so only load it when it's present and otherwise open the browser.
let WebView = null;
try {
  if (TurboModuleRegistry.get('RNCWebViewModule')) WebView = require('react-native-webview').WebView;
} catch {
  WebView = null;
}
export const canReadInApp = !!WebView;
export const WebViewComponent = WebView;

/** Open a { title, url } in the in-app reader when possible, else the browser. */
export function openDoc(doc, setDoc) {
  if (canReadInApp) setDoc(doc);
  else Linking.openURL(doc.url).catch(() => {});
}

export const isPdf = (url) => /\.pdf(\?|#|$)/i.test(url || '');

function viewerUrl(url) {
  if (Platform.OS === 'android' && isPdf(url)) {
    return `https://docs.google.com/gview?embedded=1&url=${encodeURIComponent(url)}`;
  }
  return url;
}

export default function Reader({ doc, onClose }) {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [key, setKey] = useState(0);
  if (!doc || !WebView) return null;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: '#fff' }}>
        <View style={s.bar}>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={s.btn}>✕ Close</Text>
          </Pressable>
          <Text numberOfLines={1} style={s.title}>{doc.title}</Text>
          <Pressable onPress={() => { setFailed(false); setLoading(true); setKey((k) => k + 1); }} hitSlop={10}>
            <Text style={s.btn}>↻</Text>
          </Pressable>
          <Pressable onPress={() => Linking.openURL(doc.url)} hitSlop={10} style={{ marginLeft: 14 }}>
            <Text style={s.btn}>Open ↗</Text>
          </Pressable>
        </View>
        {failed ? (
          <View style={s.center}>
            <Text style={s.msg}>Couldn't load this page in the app.</Text>
            <Pressable onPress={() => Linking.openURL(doc.url)}>
              <Text style={[s.btn, { marginTop: 12 }]}>Open in browser ↗</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <WebView
              key={key}
              source={{ uri: viewerUrl(doc.url) }}
              onLoadEnd={() => setLoading(false)}
              onError={() => { setLoading(false); setFailed(true); }}
              startInLoadingState={false}
              allowsBackForwardNavigationGestures
              setSupportMultipleWindows={false}
              originWhitelist={['*']}
            />
            {loading && (
              <View style={s.loading} pointerEvents="none">
                <ActivityIndicator size="large" color={C.primary} />
              </View>
            )}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  btn: { color: C.primary, fontWeight: '700', fontSize: 15 },
  title: { flex: 1, marginHorizontal: 12, fontWeight: '700', color: C.text, fontSize: 15 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { color: C.sub, fontSize: 15, textAlign: 'center' },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});

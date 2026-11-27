import React, { useEffect, useState } from 'react';
import { View, Text, Switch, Alert, StyleSheet } from 'react-native';
import { Card, Button, Chip, Label, C } from '../ui';
import ProfileForm from './ProfileForm';
import { validateProfile } from '../calc';
import { getAdStatus } from '../ads';

const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

export default function Settings({ state, onSaveProfile, onSaveSettings, onReset }) {
  const [draft, setDraft] = useState(state.profile);
  const [adStatus, setAdStatus] = useState(getAdStatus());
  const { settings } = state;

  // Refresh the ad status line every few seconds while Settings is open
  useEffect(() => {
    const t = setInterval(() => setAdStatus(getAdStatus()), 3000);
    return () => clearInterval(t);
  }, []);

  const save = () => {
    const err = validateProfile(draft);
    if (err) return Alert.alert('Check your inputs', err);
    onSaveProfile(draft);
    Alert.alert('Saved ✅', 'Your plan has been recalculated.');
  };

  const reset = () =>
    Alert.alert('Reset everything?', 'This deletes your plan, investments and history from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: onReset },
    ]);

  return (
    <View>
      <Card>
        <Text style={st.h}>Notifications</Text>
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>Morning target reminder</Text>
          <Switch value={settings.morningOn} onValueChange={(v) => onSaveSettings({ ...settings, morningOn: v })} />
        </View>
        {settings.morningOn ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {[6, 7, 8, 9].map((h) => (
              <Chip key={h} label={hourLabel(h)} active={settings.morningHour === h} onPress={() => onSaveSettings({ ...settings, morningHour: h })} />
            ))}
          </View>
        ) : null}
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>Evening "log it" reminder</Text>
          <Switch value={settings.eveningOn} onValueChange={(v) => onSaveSettings({ ...settings, eveningOn: v })} />
        </View>
        {settings.eveningOn ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {[20, 21, 22].map((h) => (
              <Chip key={h} label={hourLabel(h)} active={settings.eveningHour === h} onPress={() => onSaveSettings({ ...settings, eveningHour: h })} />
            ))}
          </View>
        ) : null}
        <Label style={{ marginTop: 6 }}>Times follow your phone's local time zone.</Label>
      </Card>

      <Card>
        <Text style={st.h}>Ads</Text>
        <Text style={st.status}>{adStatus}</Text>
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>Show test ads (to check ads work)</Text>
          <Switch value={!!settings.adTestMode} onValueChange={(v) => onSaveSettings({ ...settings, adTestMode: v })} />
        </View>
        <Label style={{ marginTop: 6 }}>
          If test ads show but real ones don't, the app is fine. AdMob is limiting real ads until the app is on the Play Store.
          Turn this off again so you earn from real ads.
        </Label>
      </Card>

      <Card>
        <Text style={st.h}>Your plan</Text>
        <ProfileForm profile={draft} onChange={setDraft} />
        <Button title="Save & recalculate" onPress={save} />
      </Card>

      <Button title="Reset all data" variant="danger" onPress={reset} style={{ marginBottom: 30 }} />
    </View>
  );
}

const st = StyleSheet.create({
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  switchLabel: { fontSize: 15, color: C.text, fontWeight: '600', flex: 1, paddingRight: 8 },
  status: { fontSize: 13, color: C.text, backgroundColor: '#F0F5FF', padding: 10, borderRadius: 10, marginBottom: 6 },
});

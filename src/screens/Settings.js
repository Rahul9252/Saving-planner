import React, { useEffect, useState } from 'react';
import { View, Text, Switch, Alert, StyleSheet } from 'react-native';
import { Card, Button, Chip, Label, C } from '../ui';
import ProfileForm from './ProfileForm';
import { validateProfile } from '../calc';
import { TABS } from '../tabs';
import { getAdStatus } from '../ads';
import { exportBackup, pickBackup } from '../backup';
import * as LocalAuthentication from 'expo-local-authentication';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

export default function Settings({ state, draft, setDraft, onSaveProfile, onSaveSettings, onReset, onRestore }) {
  const [adStatus, setAdStatus] = useState(getAdStatus());
  const { settings } = state;

  // Refresh the ad status line every few seconds while Settings is open
  useEffect(() => {
    const t = setInterval(() => setAdStatus(getAdStatus()), 3000);
    return () => clearInterval(t);
  }, []);

  const save = () => onSaveProfile();

  const backup = async () => {
    try {
      await exportBackup(state);
    } catch (e) {
      Alert.alert('Backup failed', String(e?.message || e));
    }
  };

  const restore = async () => {
    try {
      const data = await pickBackup();
      if (!data) return;
      Alert.alert('Restore this backup?', 'Your current data on this phone will be replaced.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', style: 'destructive', onPress: () => onRestore(data) },
      ]);
    } catch (e) {
      Alert.alert('Restore failed', String(e?.message || e));
    }
  };

  const toggleLock = async (v) => {
    if (!v) return onSaveSettings({ ...settings, appLock: false });
    const hw = await LocalAuthentication.hasHardwareAsync();
    const enrolled = hw && (await LocalAuthentication.isEnrolledAsync());
    if (!enrolled) {
      return Alert.alert('Not available', 'Set up Face ID, Touch ID, fingerprint or a phone passcode first.');
    }
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Turn on app lock' });
    if (res.success) onSaveSettings({ ...settings, appLock: true });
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
          <Text style={st.switchLabel}>Weekly nudge (this month's target)</Text>
          <Switch value={settings.morningOn} onValueChange={(v) => onSaveSettings({ ...settings, morningOn: v })} />
        </View>
        {settings.morningOn ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {DAYS.map((d, i) => (
                <Chip key={d} label={d} active={(settings.weeklyDay ?? 0) === i} onPress={() => onSaveSettings({ ...settings, weeklyDay: i })} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {[6, 7, 8, 9, 10].map((h) => (
                <Chip key={h} label={hourLabel(h)} active={settings.morningHour === h} onPress={() => onSaveSettings({ ...settings, morningHour: h })} />
              ))}
            </View>
          </>
        ) : null}
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>Remind me when PF / NPS / SIP is due</Text>
          <Switch
            value={settings.creditRemindersOn !== false}
            onValueChange={(v) => onSaveSettings({ ...settings, creditRemindersOn: v })}
          />
        </View>
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>Daily evening "log it" reminder</Text>
          <Switch value={settings.eveningOn} onValueChange={(v) => onSaveSettings({ ...settings, eveningOn: v })} />
        </View>
        {settings.eveningOn ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {[20, 21, 22].map((h) => (
              <Chip key={h} label={hourLabel(h)} active={settings.eveningHour === h} onPress={() => onSaveSettings({ ...settings, eveningHour: h })} />
            ))}
          </View>
        ) : null}
        <Label style={{ marginTop: 6 }}>Times follow your phone's local time zone. Due-date reminders come at the weekly nudge time.</Label>
      </Card>

      <Card>
        <Text style={st.h}>To-do & payment reminders</Text>
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>Remind me at 9 AM about to-dos due that day</Text>
          <Switch value={settings.todoReminders !== false} onValueChange={(v) => onSaveSettings({ ...settings, todoReminders: v })} />
        </View>
        <Label>Only tasks with a due date. Overdue pending tasks are included for up to 7 days.</Label>
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>Remind me at 9 AM when an expected payment is due</Text>
          <Switch value={settings.paymentReminders !== false} onValueChange={(v) => onSaveSettings({ ...settings, paymentReminders: v })} />
        </View>
        <Label>On the expected date, then every 7 days while it's unpaid (up to 4 weeks).</Label>
      </Card>

      <Card>
        <Text style={st.h}>Show tabs</Text>
        {TABS.filter((t) => t.key !== 'settings').map((t) => {
          const hidden = settings.hiddenTabs || [];
          return (
            <View key={t.key} style={st.switchRow}>
              <Text style={st.switchLabel}>
                {t.icon}  {t.label}
              </Text>
              <Switch
                value={!hidden.includes(t.key)}
                onValueChange={(v) =>
                  onSaveSettings({ ...settings, hiddenTabs: v ? hidden.filter((k) => k !== t.key) : [...hidden, t.key] })
                }
              />
            </View>
          );
        })}
        <Label>Hidden tabs keep their data. Settings is always shown. Market data comes from NSE and Yahoo Finance when you open that tab.</Label>
      </Card>

      <Card>
        <Text style={st.h}>Security</Text>
        <View style={st.switchRow}>
          <Text style={st.switchLabel}>App lock (Face ID / fingerprint)</Text>
          <Switch value={!!settings.appLock} onValueChange={toggleLock} />
        </View>
        <Label>Asks to unlock every time you open the app.</Label>
      </Card>

      <Card>
        <Text style={st.h}>Backup</Text>
        <Text style={{ fontSize: 13, color: C.sub, marginBottom: 6 }}>
          Your data is stored only on this phone. Save a backup to iCloud Drive, Google Drive or WhatsApp so you don't lose it
          if you change or reset your phone.
        </Text>
        <Button title="⬆️ Back up now" onPress={backup} />
        <Button title="⬇️ Restore from a backup" variant="outline" onPress={restore} />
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

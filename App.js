import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, Alert, AppState, ActivityIndicator,
  KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { C, Card, Title, Button } from './src/ui';
import { loadState, saveState, resetState, DEFAULT_STATE } from './src/storage';
import { computePlan, validateProfile, dateKey, pendingCredits } from './src/calc';
import { rescheduleAll, ensurePermission } from './src/notifications';
import ProfileForm from './src/screens/ProfileForm';
import InvestmentsForm from './src/screens/InvestmentsForm';
import Home from './src/screens/Home';
import Log from './src/screens/Log';
import Settings from './src/screens/Settings';
import { AdBanner } from './src/ads';
import Recurring, { PendingCredits } from './src/screens/Recurring';

const TABS = [
  { key: 'home', label: 'Home', icon: '🏠' },
  { key: 'invest', label: 'Invest', icon: '💼' },
  { key: 'log', label: 'Log', icon: '✍️' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState('home');
  const [step, setStep] = useState(1); // onboarding step
  const [tick, setTick] = useState(0); // bumps when the app comes back to foreground (new day etc.)
  const [investDraft, setInvestDraft] = useState(null);
  const scrollRef = useRef(null);

  // Load saved data
  useEffect(() => {
    loadState().then((s) => {
      setState(s);
      setInvestDraft({ balances: s.balances, rates: s.profile.rates });
    });
  }, []);

  // Recalculate + refresh the next week of notifications whenever the app is opened
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setTick((t) => t + 1);
    });
    return () => sub.remove();
  }, []);

  // Persist and reschedule on every change
  useEffect(() => {
    if (!state) return;
    saveState(state);
    if (state.onboarded) rescheduleAll(state);
  }, [state, tick]);

  const plan = useMemo(
    () =>
      state && state.onboarded
        ? computePlan(state.profile, state.balances, state.entries, new Date(), state.recurring)
        : null,
    [state, tick]
  );

  const pending = useMemo(
    () => (state && state.onboarded ? pendingCredits(state.recurring, state.profile, new Date()) : []),
    [state, tick]
  );

  // Keep the Invest tab's editable balances in sync when balances change elsewhere (logging, confirmations)
  const balancesKey = state ? JSON.stringify(state.balances) : '';
  useEffect(() => {
    if (state) setInvestDraft((d) => (d ? { ...d, balances: state.balances } : d));
  }, [balancesKey]);

  if (!state) {
    return (
      <View style={[st.fill, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  const update = (patch) => setState((s) => ({ ...s, ...patch }));
  const goTab = (t) => {
    setTab(t);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // ---------- Actions ----------
  const addEntry = (amount, bucket) =>
    setState((s) => ({
      ...s,
      entries: [...s.entries, { id: `${Date.now()}`, date: dateKey(), amount, bucket }],
      balances: { ...s.balances, [bucket]: String((Number(s.balances[bucket]) || 0) + amount) },
    }));

  const deleteEntry = (id) =>
    setState((s) => {
      const e = s.entries.find((x) => x.id === id);
      if (!e) return s;
      return {
        ...s,
        entries: s.entries.filter((x) => x.id !== id),
        balances: { ...s.balances, [e.bucket]: String(Math.max(0, (Number(s.balances[e.bucket]) || 0) - e.amount)) },
      };
    });

  // Recurring (auto) investments
  const saveRecurring = (item) =>
    setState((s) => {
      const exists = s.recurring.some((r) => r.id === item.id);
      return { ...s, recurring: exists ? s.recurring.map((r) => (r.id === item.id ? item : r)) : [...s.recurring, item] };
    });
  const deleteRecurring = (id) => setState((s) => ({ ...s, recurring: s.recurring.filter((r) => r.id !== id) }));

  const markProcessed = (s, p) =>
    s.recurring.map((r) => (r.id === p.itemId ? { ...r, processed: [...(r.processed || []), p.date].slice(-120) } : r));

  const confirmCredit = (p, amount) =>
    setState((s) => ({
      ...s,
      recurring: markProcessed(s, p),
      entries: [...s.entries, { id: `${Date.now()}-${p.itemId}-${p.date}`, date: p.date, amount, bucket: p.bucket, auto: true }],
      balances: { ...s.balances, [p.bucket]: String((Number(s.balances[p.bucket]) || 0) + amount) },
    }));

  const skipCredit = (p) => setState((s) => ({ ...s, recurring: markProcessed(s, p) }));

  const confirmAll = () =>
    setState((s) => {
      let next = s;
      pending.forEach((p) => {
        next = {
          ...next,
          recurring: markProcessed(next, p),
          entries: [...next.entries, { id: `${Date.now()}-${p.itemId}-${p.date}`, date: p.date, amount: p.amount, bucket: p.bucket, auto: true }],
          balances: { ...next.balances, [p.bucket]: String((Number(next.balances[p.bucket]) || 0) + p.amount) },
        };
      });
      return next;
    });

  const saveInvestments = () => {
    update({ balances: investDraft.balances, profile: { ...state.profile, rates: investDraft.rates } });
    Alert.alert('Saved ✅', 'Your plan has been recalculated.');
  };

  const finishOnboarding = async () => {
    await ensurePermission();
    setState((s) => ({
      ...s,
      onboarded: true,
      balances: investDraft.balances,
      profile: { ...s.profile, rates: investDraft.rates },
    }));
    setTab('home');
  };

  const doReset = async () => {
    await resetState();
    setState(DEFAULT_STATE);
    setInvestDraft({ balances: DEFAULT_STATE.balances, rates: DEFAULT_STATE.profile.rates });
    setStep(1);
    rescheduleAll(DEFAULT_STATE);
  };

  // ---------- Onboarding ----------
  if (!state.onboarded) {
    return (
      <Screen scrollRef={scrollRef}>
        <Text style={st.brand}>RetireReady</Text>
        <Text style={st.stepText}>Step {step} of 2</Text>
        {step === 1 ? (
          <Card>
            <Title>Your retirement plan</Title>
            <ProfileForm profile={state.profile} onChange={(p) => update({ profile: p })} />
            <Button
              title="Next: your investments →"
              onPress={() => {
                const err = validateProfile(state.profile);
                if (err) return Alert.alert('Check your inputs', err);
                setStep(2);
                scrollRef.current?.scrollTo({ y: 0, animated: false });
              }}
            />
          </Card>
        ) : (
          <Card>
            <Title>What you have today</Title>
            <InvestmentsForm
              balances={investDraft.balances}
              profile={{ ...state.profile, rates: investDraft.rates }}
              onChangeBalances={(b) => setInvestDraft((d) => ({ ...d, balances: b }))}
              onChangeRates={(r) => setInvestDraft((d) => ({ ...d, rates: r }))}
            />
            <Button title="Show my plan 🚀" onPress={finishOnboarding} />
            <Button title="← Back" variant="outline" onPress={() => setStep(1)} />
          </Card>
        )}
      </Screen>
    );
  }

  // ---------- Main app ----------
  return (
    <View style={st.fill}>
      <Screen scrollRef={scrollRef} withTabs adTestMode={!!state.settings.adTestMode}>
        {tab === 'home' && (
          <>
            <PendingCredits pending={pending} onConfirm={confirmCredit} onSkip={skipCredit} onConfirmAll={confirmAll} />
            <Home plan={plan} profile={state.profile} onLog={() => goTab('log')} />
          </>
        )}
        {tab === 'invest' && (
          <Card>
            <Title>Current investments</Title>
            <InvestmentsForm
              balances={investDraft.balances}
              profile={{ ...state.profile, rates: investDraft.rates }}
              onChangeBalances={(b) => setInvestDraft((d) => ({ ...d, balances: b }))}
              onChangeRates={(r) => setInvestDraft((d) => ({ ...d, rates: r }))}
            />
            <Button title="Save & recalculate" onPress={saveInvestments} />
          </Card>
        )}
        {tab === 'invest' && (
          <Recurring items={state.recurring} profile={state.profile} onSave={saveRecurring} onDelete={deleteRecurring} />
        )}
        {tab === 'log' && (
          <Log
            plan={plan}
            entries={state.entries}
            onAdd={addEntry}
            onDelete={deleteEntry}
          />
        )}
        {tab === 'settings' && (
          <Settings
            key={state.profile.dob + state.profile.monthlyExpense}
            state={state}
            onSaveProfile={(p) => update({ profile: { ...p, rates: state.profile.rates } })}
            onSaveSettings={(s) => update({ settings: s })}
            onReset={doReset}
          />
        )}
      </Screen>

      <AdBanner position="bottom" testMode={!!state.settings.adTestMode} />

      <SafeAreaView edges={['bottom']} style={st.tabBar}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => goTab(t.key)} style={st.tab}>
            <Text style={{ fontSize: 20, opacity: tab === t.key ? 1 : 0.5 }}>{t.icon}</Text>
            <Text style={[st.tabLabel, tab === t.key && { color: C.primary }]}>{t.label}</Text>
          </Pressable>
        ))}
      </SafeAreaView>
    </View>
  );
}

function Screen({ children, scrollRef, withTabs, adTestMode }) {
  return (
    <SafeAreaView edges={['top']} style={st.fill}>
      <StatusBar style="dark" />
      {withTabs ? <AdBanner position="top" testMode={adTestMode} /> : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: 16, paddingBottom: withTabs ? 24 : 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  brand: { fontSize: 28, fontWeight: '900', color: C.primary, marginTop: 8 },
  stepText: { fontSize: 14, color: C.sub, marginBottom: 12 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: 'center', paddingBottom: 6 },
  tabLabel: { fontSize: 12, color: C.sub, fontWeight: '700', marginTop: 2 },
});

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, Alert, AppState, ActivityIndicator, RefreshControl,
  KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { C, Card, Title, Button } from './src/ui';
import { loadState, saveState, resetState, DEFAULT_STATE, normalizeState } from './src/storage';
import { computePlan, validateProfile, dateKey, pendingCredits, monthKey, monthStreak, lastMonthSummary, goalPlan } from './src/calc';
import { rescheduleAll, ensurePermission } from './src/notifications';
import ProfileForm from './src/screens/ProfileForm';
import InvestmentsForm from './src/screens/InvestmentsForm';
import Home from './src/screens/Home';
import Log from './src/screens/Log';
import Settings from './src/screens/Settings';
import { AdBanner, showRewarded, rewardedAvailable } from './src/ads';
import Goals from './src/screens/Goals';
import Market from './src/screens/Market';
import { FutureEvents, RetirementIncome } from './src/screens/PlanExtras';
import { formatShort } from './src/format';
import * as LocalAuthentication from 'expo-local-authentication';
import Recurring, { PendingCredits } from './src/screens/Recurring';
import Todo from './src/screens/Todo';
import Expense from './src/screens/Expense';
import Study from './src/screens/Study';
import Library from './src/screens/Library';
import { visibleTabs, PLAN_TABS } from './src/tabs';

const APP_NAME = 'Everyday Planner';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState(null); // set to the first visible tab once data loads
  const [step, setStep] = useState(1); // onboarding step
  const [tick, setTick] = useState(0); // bumps when the app comes back to foreground (new day etc.)
  const [investDraft, setInvestDraft] = useState(null);
  const [locked, setLocked] = useState(false);
  const [logGoal, setLogGoal] = useState(null); // goal pre-selected when opening Log from a goal
  const [marketPull, setMarketPull] = useState(0); // pull-to-refresh counter for the Market tab
  const [marketRefreshing, setMarketRefreshing] = useState(false);
  const [profileDraft, setProfileDraft] = useState(null); // unsaved edits on Settings → Your plan
  const [calcAt, setCalcAt] = useState(Date.now()); // when the plan was last recalculated
  const bgAt = useRef(0);
  const scrollRef = useRef(null);

  // Load saved data
  useEffect(() => {
    loadState().then((s) => {
      setState(s);
      if (s.settings.appLock) setLocked(true);
      setInvestDraft({ balances: s.balances, rates: s.profile.rates });
    });
  }, []);

  // Recalculate + refresh the next week of notifications whenever the app is opened
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        setTick((t) => t + 1);
        // Re-lock if the app was in the background for more than 30 seconds
        if (bgAt.current && Date.now() - bgAt.current > 30000) setLocked((l) => l || 'check');
      } else if (st === 'background') {
        bgAt.current = Date.now();
      }
    });
    return () => sub.remove();
  }, []);

  // Persist and reschedule on every change
  useEffect(() => {
    if (!state) return;
    saveState(state);
    rescheduleAll(state); // to-do reminders work even before the retirement plan is set up
  }, [state, tick]);

  const plan = useMemo(
    () =>
      state && state.onboarded
        ? computePlan(state.profile, state.balances, state.entries, new Date(), state.recurring, {
            events: state.events,
            income: state.income,
            withChart: true,
          })
        : null,
    [state, tick]
  );

  const pending = useMemo(
    () => (state && state.onboarded ? pendingCredits(state.recurring, state.profile, new Date()) : []),
    [state, tick]
  );

  useEffect(() => {
    if (plan) setCalcAt(Date.now());
  }, [plan]);

  // Unsaved edits on the Invest tab (balances / growth rates) and Settings (plan)
  const same = (x, y) => String(x ?? '') === String(y ?? '');
  const investDirty =
    !!(state && investDraft) &&
    (['pf', 'nps', 'mf', 'fd'].some((k) => !same(investDraft.balances[k], state.balances[k])) ||
      ['pf', 'nps', 'mf', 'fd'].some((k) => !same(investDraft.rates[k], state.profile.rates[k])));
  const profileDirty =
    !!(state && profileDraft) &&
    ['monthlyExpense', 'expectedReturn', 'inflation', 'postReturn', 'dob', 'retireAge', 'planTillAge'].some(
      (k) => !same(profileDraft[k], state.profile[k])
    );

  // Record this month's target + retirement age once per month (for streak and monthly summary)
  const thisMonth = monthKey();
  useEffect(() => {
    if (!state || !plan || state.snapshots[thisMonth]) return;
    setState((s) => ({ ...s, snapshots: { ...s.snapshots, [thisMonth]: { target: plan.sip, goalAge: plan.goalAge } } }));
  }, [plan, thisMonth]);

  const streak = useMemo(() => (state ? monthStreak(state.entries, state.snapshots) : 0), [state]);
  const summary = useMemo(
    () => (state && plan ? lastMonthSummary(state.entries, state.snapshots, plan.goalAge) : null),
    [state, plan]
  );
  const goalsExtra = useMemo(
    () => (state ? state.goals.reduce((sum, g) => sum + goalPlan(g, state.profile, new Date(), state.entries).requiredExtra, 0) : 0),
    [state]
  );

  // "What if" stress tests: all growth rates 2% lower, or inflation 1% higher
  const whatIf = useMemo(() => {
    if (!state || !state.onboarded) return null;
    const p = state.profile;
    const minus2 = (v, d) => String(Math.max(0, (Number(v === '' || v == null ? d : v) || 0) - 2));
    const low = {
      ...p,
      expectedReturn: minus2(p.expectedReturn, 12),
      rates: { pf: minus2(p.rates.pf, 8.25), nps: minus2(p.rates.nps, 10), mf: p.rates.mf === '' ? '' : minus2(p.rates.mf, 12), fd: minus2(p.rates.fd, 7) },
      postReturn: minus2(p.postReturn, 7),
    };
    const hot = { ...p, inflation: String((Number(p.inflation) || 0) + 1) };
    const extras = { events: state.events, income: state.income };
    const a = computePlan(low, state.balances, state.entries, new Date(), state.recurring, extras);
    const b = computePlan(hot, state.balances, state.entries, new Date(), state.recurring, extras);
    return { lowReturn: { sip: a.sip, goalAge: a.goalAge }, highInflation: { sip: b.sip, goalAge: b.goalAge } };
  }, [state, tick]);

  // Keep the Invest tab's editable balances in sync when balances change elsewhere (logging, confirmations)
  const balancesKey = state ? JSON.stringify(state.balances) : '';
  useEffect(() => {
    if (state) setInvestDraft((d) => (d ? { ...d, balances: state.balances } : d));
  }, [balancesKey]);

  // Open on the first visible tab, and move off a tab that was just hidden
  const tabsKey = state ? (state.settings.hiddenTabs || []).join(',') : '';
  useEffect(() => {
    if (!state) return;
    const keys = visibleTabs(state.settings).map((t) => t.key);
    if (!tab || !keys.includes(tab)) setTab(keys[0]);
  }, [tabsKey, !!state]);

  if (!state || !tab) {
    return (
      <View style={[st.fill, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  if (locked && state.settings.appLock) {
    return <LockScreen onUnlock={() => setLocked(false)} />;
  }

  const update = (patch) => setState((s) => ({ ...s, ...patch }));

  // Generic add/edit/delete for list-type data (events, income, goals)
  const saveIn = (key) => (item) =>
    setState((s) => {
      const exists = s[key].some((x) => x.id === item.id);
      return { ...s, [key]: exists ? s[key].map((x) => (x.id === item.id ? item : x)) : [...s[key], item] };
    });
  const deleteIn = (key) => (id) => setState((s) => ({ ...s, [key]: s[key].filter((x) => x.id !== id) }));

  const testMode = !!state.settings.adTestMode;
  const chartUnlocked = !rewardedAvailable(testMode) || (state.settings.chartUnlockedUntil || 0) > Date.now();
  const unlockChart = async () => {
    const res = await showRewarded(testMode);
    const unlock = () =>
      setState((s) => ({ ...s, settings: { ...s.settings, chartUnlockedUntil: Date.now() + 24 * 3600 * 1000 } }));
    if (res === 'earned') unlock();
    else if (res === 'unavailable') {
      unlock();
      Alert.alert('Unlocked 🎉', 'No ad was available right now, so the chart is unlocked for free for 24 hours.');
    } else Alert.alert('Almost!', 'Watch the ad to the end to unlock the chart.');
  };

  const restore = (data) => {
    const s = normalizeState(data);
    setState(s);
    setInvestDraft({ balances: s.balances, rates: s.profile.rates });
    Alert.alert('Restored ✅', 'Your backup has been restored.');
  };
  const switchTab = (t) => {
    if (t !== 'log') setLogGoal(null);
    setTab(t);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  const goTab = (t) => {
    const leavingDirty = t !== tab && ((tab === 'invest' && investDirty) || (tab === 'settings' && profileDirty));
    if (!leavingDirty) return switchTab(t);
    Alert.alert('Save changes?', "You changed some numbers but didn't save them.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          if (tab === 'invest') discardInvestments();
          else setProfileDraft(null);
          switchTab(t);
        },
      },
      {
        text: 'Save',
        onPress: () => {
          if (tab === 'invest') {
            saveInvestments(true);
            switchTab(t);
          } else if (saveProfile(true)) switchTab(t);
        },
      },
    ]);
  };

  // ---------- To-do & Expense ----------
  const addTask = (title, note, due = '') =>
    setState((s) => ({ ...s, tasks: [{ id: newId(), title, note, due, done: false, createdAt: new Date().toISOString() }, ...s.tasks] }));
  const updateTask = (id, patch) => setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  const completeTasks = (ids, comment) => {
    const now = new Date().toISOString();
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (ids.includes(t.id) ? { ...t, done: true, completedAt: now, comment } : t)) }));
  };
  const reopenTask = (id) =>
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: false, completedAt: null, comment: '' } : t)) }));
  const deleteTasks = (ids) => setState((s) => ({ ...s, tasks: s.tasks.filter((t) => !ids.includes(t.id)) }));
  const addMoney = (type, amount, note) =>
    setState((s) => ({ ...s, money: [{ id: newId(), type, amount, note, at: new Date().toISOString() }, ...s.money] }));
  const deleteMoney = (id) => setState((s) => ({ ...s, money: s.money.filter((m) => m.id !== id) }));
  const addExpected = (amount, note, due) =>
    setState((s) => ({
      ...s,
      expected: [...s.expected, { id: newId(), amount, original: amount, note, due, createdAt: new Date().toISOString() }],
    }));
  const updateExpected = (id, patch) =>
    setState((s) => ({
      ...s,
      expected: s.expected.map((x) => {
        if (x.id !== id) return x;
        // Editing the amount changes what's still pending; keep "already received" the same
        const received = (x.original || x.amount) - x.amount;
        return { ...x, ...patch, original: patch.amount + received };
      }),
    }));
  const deleteExpected = (id) => setState((s) => ({ ...s, expected: s.expected.filter((x) => x.id !== id) }));
  // Money arrived: add it to real income; whatever is left stays expected
  const receiveExpected = (id, amount) =>
    setState((s) => {
      const x = s.expected.find((e) => e.id === id);
      if (!x) return s;
      const left = Math.round((x.amount - amount) * 100) / 100;
      return {
        ...s,
        money: [
          { id: newId(), type: 'income', amount, note: x.note || 'Expected payment', at: new Date().toISOString(), fromExpected: true },
          ...s.money,
        ],
        expected: left > 0 ? s.expected.map((e) => (e.id === id ? { ...e, amount: left } : e)) : s.expected.filter((e) => e.id !== id),
      };
    });

  // ---------- Actions ----------
  const addEntry = (amount, bucket, goalId = null) =>
    setState((s) =>
      goalId
        ? {
            ...s,
            entries: [...s.entries, { id: `${Date.now()}`, date: dateKey(), amount, goalId }],
            goals: s.goals.map((g) => (g.id === goalId ? { ...g, saved: (Number(g.saved) || 0) + amount } : g)),
          }
        : {
            ...s,
            entries: [...s.entries, { id: `${Date.now()}`, date: dateKey(), amount, bucket }],
            balances: { ...s.balances, [bucket]: String((Number(s.balances[bucket]) || 0) + amount) },
          }
    );

  const deleteEntry = (id) =>
    setState((s) => {
      const e = s.entries.find((x) => x.id === id);
      if (!e) return s;
      if (e.goalId)
        return {
          ...s,
          entries: s.entries.filter((x) => x.id !== id),
          goals: s.goals.map((g) => (g.id === e.goalId ? { ...g, saved: Math.max(0, (Number(g.saved) || 0) - e.amount) } : g)),
        };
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

  const saveInvestments = (silent = false) => {
    setState((s) => ({ ...s, balances: investDraft.balances, profile: { ...s.profile, rates: investDraft.rates } }));
    if (!silent) Alert.alert('Saved ✅', 'Your plan has been recalculated.');
  };
  const discardInvestments = () => setInvestDraft({ balances: state.balances, rates: state.profile.rates });

  const saveProfile = (silent = false) => {
    if (!profileDraft) return true;
    const err = validateProfile(profileDraft);
    if (err) {
      Alert.alert('Check your inputs', err);
      return false;
    }
    setState((s) => ({ ...s, profile: { ...profileDraft, rates: s.profile.rates } }));
    setProfileDraft(null);
    if (!silent) Alert.alert('Saved ✅', 'Your plan has been recalculated.');
    return true;
  };

  // Reload saved data and recalculate everything (plan, scenarios, what-if, goals, reminders)
  const recalculate = async () => {
    const saved = await loadState();
    setState(saved);
    setTick((t) => t + 1);
    setCalcAt(Date.now());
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
    setTab(visibleTabs(DEFAULT_STATE.settings)[0].key);
    rescheduleAll(DEFAULT_STATE);
  };

  // ---------- Retirement setup (shown on plan tabs until done) ----------
  const needsSetup = !state.onboarded && PLAN_TABS.includes(tab);
  const onboarding = needsSetup && (
      <>
        <Text style={st.brand}>Retirement plan</Text>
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
      </>
  );
  const fullScreenTab = tab === 'todo' || tab === 'expense' || tab === 'study' || tab === 'pdfs';

  // ---------- Main app ----------
  return (
    <View style={st.fill}>
      {fullScreenTab ? (
        <SafeAreaView edges={['top']} style={st.fill}>
          <StatusBar style="dark" />
          {tab === 'todo' ? (
            <Todo
              tasks={state.tasks}
              onAdd={addTask}
              onUpdate={updateTask}
              onComplete={completeTasks}
              onReopen={reopenTask}
              onDelete={deleteTasks}
            />
          ) : tab === 'pdfs' ? (
            <Library library={state.library} onChange={(library) => update({ library })} />
          ) : tab === 'study' ? (
            <Study study={state.study} onChange={(study) => update({ study })} />
          ) : (
            <Expense
              entries={state.money}
              expected={state.expected}
              onAdd={addMoney}
              onDelete={deleteMoney}
              onAddExpected={addExpected}
              onReceiveExpected={receiveExpected}
              onUpdateExpected={updateExpected}
              onDeleteExpected={deleteExpected}
            />
          )}
        </SafeAreaView>
      ) : (
      <Screen
        scrollRef={scrollRef}
        withTabs
        adTestMode={!!state.settings.adTestMode}
        refreshControl={
          tab === 'market' ? (
            <RefreshControl
              refreshing={marketRefreshing}
              onRefresh={() => {
                setMarketRefreshing(true);
                setMarketPull((n) => n + 1);
              }}
            />
          ) : undefined
        }
      >
        {onboarding}
        {tab === 'market' && (
          <Market
            pullCount={marketPull}
            onRefreshDone={() => setMarketRefreshing(false)}
            onScrollTop={() => scrollRef.current?.scrollTo({ y: 0, animated: false })}
          />
        )}
        {!needsSetup && tab === 'home' && (
          <>
            <PendingCredits pending={pending} onConfirm={confirmCredit} onSkip={skipCredit} onConfirmAll={confirmAll} />
            <Home
              plan={plan}
              profile={state.profile}
              settings={state.settings}
              streak={streak}
              summary={summary}
              goalsExtra={goalsExtra}
              onLog={() => goTab('log')}
              onToggleTodaysMoney={(v) => update({ settings: { ...state.settings, todaysMoney: v } })}
              chartUnlocked={chartUnlocked}
              onUnlockChart={unlockChart}
              whatIf={whatIf}
              goals={state.goals}
              entries={state.entries}
              calcAt={calcAt}
              onRecalculate={recalculate}
              unsaved={{ invest: investDirty, profile: profileDirty }}
              onSaveUnsaved={() => {
                if (investDirty) saveInvestments(true);
                if (profileDirty) saveProfile(true);
              }}
              onDiscardUnsaved={() => {
                if (investDirty) discardInvestments();
                setProfileDraft(null);
              }}
              onInvestGoal={(id) => {
                setLogGoal(id);
                goTab('log');
              }}
            />
          </>
        )}
        {!needsSetup && tab === 'invest' && (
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
        {!needsSetup && tab === 'invest' && (
          <>
            <Recurring items={state.recurring} profile={state.profile} onSave={saveRecurring} onDelete={deleteRecurring} />
            <FutureEvents items={state.events} onSave={saveIn('events')} onDelete={deleteIn('events')} />
            <RetirementIncome
              items={state.income}
              profile={state.profile}
              incomeSaves={plan.incomeSaves}
              onSave={saveIn('income')}
              onDelete={deleteIn('income')}
              formatMoney={formatShort}
            />
          </>
        )}
        {!needsSetup && tab === 'goals' && (
          <Goals
            goals={state.goals}
            profile={state.profile}
            entries={state.entries}
            onSave={saveIn('goals')}
            onDelete={deleteIn('goals')}
            onInvest={(id) => {
              setLogGoal(id);
              goTab('log');
            }}
          />
        )}
        {!needsSetup && tab === 'log' && (
          <Log
            plan={plan}
            entries={state.entries}
            key={`log-${logGoal || 'ret'}`}
            goals={state.goals}
            initialGoalId={logGoal}
            onAdd={addEntry}
            onDelete={deleteEntry}
          />
        )}
        {tab === 'settings' && (
          <Settings
            state={state}
            draft={profileDraft || state.profile}
            setDraft={setProfileDraft}
            onSaveProfile={() => saveProfile()}
            onSaveSettings={(s) => update({ settings: s })}
            onReset={doReset}
            onRestore={restore}
          />
        )}
      </Screen>
      )}

      <AdBanner position="bottom" testMode={!!state.settings.adTestMode} />

      <SafeAreaView edges={['bottom']} style={st.tabBar}>
        {visibleTabs(state.settings).map((t) => (
          <Pressable key={t.key} onPress={() => goTab(t.key)} style={st.tab}>
            <Text style={{ fontSize: 20, opacity: tab === t.key ? 1 : 0.5 }}>{t.icon}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[st.tabLabel, tab === t.key && { color: C.primary }]}>{t.label}</Text>
          </Pressable>
        ))}
      </SafeAreaView>
    </View>
  );
}

function LockScreen({ onUnlock }) {
  const unlock = async () => {
    try {
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: `Unlock ${APP_NAME}` });
      if (res.success) onUnlock();
    } catch {}
  };
  useEffect(() => {
    unlock();
  }, []);
  return (
    <View style={[st.fill, { justifyContent: 'center', alignItems: 'center', padding: 30 }]}>
      <Text style={{ fontSize: 48 }}>🔒</Text>
      <Text style={[st.brand, { marginBottom: 20 }]}>{APP_NAME}</Text>
      <Button title="Unlock" onPress={unlock} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

function Screen({ children, scrollRef, withTabs, adTestMode, refreshControl }) {
  return (
    <SafeAreaView edges={['top']} style={st.fill}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: 16, paddingBottom: withTabs ? 24 : 40 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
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
  tabLabel: { fontSize: 11, color: C.sub, fontWeight: '700', marginTop: 2, paddingHorizontal: 1 },
});

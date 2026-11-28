import React from 'react';
import { View, Text } from 'react-native';
import { Field, Chip, Label, C, DateField, Collapsible } from '../ui';

const RETURN_PRESETS = ['8', '10', '12', '14'];
const INFLATION_PRESETS = ['5', '6', '7'];

/** Shared by first-time setup and Settings. */
export default function ProfileForm({ profile, onChange }) {
  const set = (k) => (v) => onChange({ ...profile, [k]: v.replace(/[^0-9.\-/]/g, '') });

  return (
    <View>
      <Field
        label="Current monthly expense"
        value={profile.monthlyExpense}
        onChangeText={set('monthlyExpense')}
        placeholder="e.g. 50000"
        suffix="₹ / month"
        hint="Everything you spend in a month today: rent, food, EMIs, school, etc."
      />

      <Label>Expected return on investments</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {RETURN_PRESETS.map((r) => (
          <Chip key={r} label={`${r}%`} active={profile.expectedReturn === r} onPress={() => set('expectedReturn')(r)} />
        ))}
      </View>
      <Field label="…or type your own" value={profile.expectedReturn} onChangeText={set('expectedReturn')} suffix="% / yr" />

      <Label>Expected inflation</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {INFLATION_PRESETS.map((r) => (
          <Chip key={r} label={`${r}%`} active={profile.inflation === r} onPress={() => set('inflation')(r)} />
        ))}
      </View>
      <Field label="…or type your own" value={profile.inflation} onChangeText={set('inflation')} suffix="% / yr" />

      <DateField
        label="Date of birth"
        value={profile.dob}
        onChange={(v) => onChange({ ...profile, dob: v })}
        maximumDate={new Date()}
        fallback={new Date(1990, 0, 1)}
      />
      <Field label="Retirement age (target)" value={profile.retireAge} onChangeText={set('retireAge')} keyboardType="number-pad" suffix="years" />
      <Field
        label="Plan till age"
        value={profile.planTillAge}
        onChangeText={set('planTillAge')}
        keyboardType="number-pad"
        suffix="years"
        hint="Your money should last until this age."
      />
      <Collapsible title="Advanced">
        <Field
          label="Return after retirement"
          value={profile.postReturn}
          onChangeText={set('postReturn')}
          suffix="% / yr"
          hint="Usually lower, as money moves to safer options after retirement. 7% is a sensible default."
        />
      </Collapsible>
      <Text style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>
        All data stays on this phone.
      </Text>
    </View>
  );
}

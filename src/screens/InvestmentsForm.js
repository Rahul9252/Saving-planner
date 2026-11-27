import React from 'react';
import { View, Text } from 'react-native';
import { Field, C } from '../ui';
import { BUCKETS } from '../calc';
import { formatINR } from '../format';

const clean = (v) => v.replace(/[^0-9.]/g, '');

/** Current balances + growth rate per bucket. Shared by setup and the Invest tab. */
export default function InvestmentsForm({ balances, profile, onChangeBalances, onChangeRates }) {
  const total = BUCKETS.reduce((s, b) => s + (Number(balances[b.key]) || 0), 0);
  return (
    <View>
      {BUCKETS.map((b) => (
        <View key={b.key} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 2 }}>
            <Field
              label={b.label}
              value={balances[b.key]}
              onChangeText={(v) => onChangeBalances({ ...balances, [b.key]: clean(v) })}
              placeholder="0"
              suffix="₹"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Growth"
              value={profile.rates[b.key]}
              onChangeText={(v) => onChangeRates({ ...profile.rates, [b.key]: clean(v) })}
              placeholder={b.defaultRate === null ? profile.expectedReturn : String(b.defaultRate)}
              suffix="%"
            />
          </View>
        </View>
      ))}
      <Text style={{ fontSize: 13, color: C.sub, marginBottom: 8 }}>
        Total today: <Text style={{ fontWeight: '800', color: C.text }}>{formatINR(total)}</Text>
        {'\n'}Leave MF growth blank to use your expected return.
      </Text>
    </View>
  );
}

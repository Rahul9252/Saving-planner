import React from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Platform as RNPlatform, Modal } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

export const C = {
  bg: '#F4F6FB',
  card: '#FFFFFF',
  text: '#14213D',
  sub: '#5C6784',
  primary: '#1B6EF3',
  good: '#12A15A',
  warn: '#E8890C',
  bad: '#D93B3B',
  border: '#E1E6F0',
  track: '#E6ECF7',
};

export function Card({ children, style }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Title({ children, style }) {
  return <Text style={[s.title, style]}>{children}</Text>;
}

export function Label({ children, style }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Field({ label, hint, value, onChangeText, keyboardType = 'decimal-pad', placeholder, suffix }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          value={String(value ?? '')}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor="#9AA3B8"
        />
        {suffix ? <Text style={s.suffix}>{suffix}</Text> : null}
      </View>
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Button({ title, onPress, variant = 'primary', style }) {
  const outline = variant === 'outline';
  const danger = variant === 'danger';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        outline && s.btnOutline,
        danger && { backgroundColor: C.bad },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      <Text style={[s.btnText, outline && { color: C.primary }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]}>
      <Text style={[s.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ value, color = C.primary }) {
  return (
    <View style={s.track}>
      <View style={[s.fill, { width: `${Math.max(2, Math.min(100, value * 100))}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Row({ label, value, strong }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={[s.rowValue, strong && { fontWeight: '800', color: C.text }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#14213D',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  title: { fontSize: 22, fontWeight: '800', color: C.text, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: C.sub, marginBottom: 6 },
  hint: { fontSize: 12, color: C.sub, marginTop: 4 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: '#FAFBFE',
    paddingHorizontal: 12,
  },
  input: { flex: 1, fontSize: 17, color: C.text, paddingVertical: 12 },
  suffix: { fontSize: 15, color: C.sub, marginLeft: 6 },
  btn: { backgroundColor: C.primary, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 6 },
  btnOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.primary },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 14, color: C.text, fontWeight: '600' },
  track: { height: 12, backgroundColor: C.track, borderRadius: 6, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
  rowLabel: { fontSize: 15, color: C.sub, flex: 1, paddingRight: 8 },
  rowValue: { fontSize: 15, color: C.text, fontWeight: '600' },
});

// ─── Date picker field (stores DD-MM-YYYY text) ───────────────────────────────

const pad = (n) => String(n).padStart(2, '0');
const toText = (d) => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
const fromText = (t) => {
  const m = String(t || '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
};

export function DateField({ label, value, onChange, placeholder = 'Tap to pick a date', minimumDate, maximumDate, hint, fallback }) {
  const [open, setOpen] = React.useState(false);
  const [temp, setTemp] = React.useState(null);
  const current = fromText(value) || fallback || new Date();

  const show = () => {
    if (RNPlatform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate,
        maximumDate,
        onChange: (e, d) => {
          if (e.type === 'set' && d) onChange(toText(d));
        },
      });
    } else {
      setTemp(current);
      setOpen(true);
    }
  };

  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Pressable onPress={show} style={[s.inputRow, { paddingVertical: 12 }]}>
        <Text style={{ fontSize: 17, color: value ? C.text : '#9AA3B8', flex: 1 }}>{value || placeholder}</Text>
        <Text style={{ fontSize: 16 }}>📅</Text>
      </Pressable>
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
      {RNPlatform.OS === 'ios' ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' }}>
            <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: 34 }}>
              <DateTimePicker
                value={temp || current}
                mode="date"
                display="spinner"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={(e, d) => d && setTemp(d)}
                themeVariant="light"
              />
              <Button
                title="Done"
                onPress={() => {
                  onChange(toText(temp || current));
                  setOpen(false);
                }}
              />
              <Button title="Cancel" variant="outline" onPress={() => setOpen(false)} />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

/** Small collapsible section ("Advanced"). */
export function Collapsible({ title, children, initiallyOpen = false }) {
  const [open, setOpen] = React.useState(initiallyOpen);
  return (
    <View style={{ marginBottom: 8 }}>
      <Pressable onPress={() => setOpen(!open)} style={{ paddingVertical: 8 }}>
        <Text style={{ color: C.primary, fontWeight: '700', fontSize: 14 }}>
          {open ? '▾' : '▸'} {title}
        </Text>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

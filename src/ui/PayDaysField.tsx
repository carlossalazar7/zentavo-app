// Cada cuánto y qué día le pagan a la persona.
import { useState } from 'react';
import { View } from 'react-native';
import { typeWhole } from '../domain/money';
import { DEFAULT_PAY_DAYS, DEFAULT_WEEKDAY, type PaySchedule } from '../domain/paydays';
import type { PayFrequency } from '../domain/types';
import { Chip, Field, Segmented, T } from './components';

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const USUAL = [DEFAULT_PAY_DAYS, [1, 16]];

const defaults = (frequency: PayFrequency): number[] => {
  if (frequency === 'Quincenal') return DEFAULT_PAY_DAYS;
  return frequency === 'Mensual' ? [30] : [DEFAULT_WEEKDAY];
};

const same = (a: number[], b: number[]) => a.length === b.length && a.every((day, i) => day === b[i]);
const asNumbers = (texts: string[]) => texts.map(Number);

/** Lo que falta para poder guardar, o null si los días están completos. */
export function payDaysProblem({ frequency, days }: PaySchedule): string | null {
  if (frequency === 'Semanal') return null;
  if (days.some((day) => !day)) return 'Escribe qué día te pagan (del 1 al 31).';
  return new Set(days).size < days.length ? 'Los dos días de pago deben ser distintos.' : null;
}

export function PayDaysField({ value, onChange }: Readonly<{ value: PaySchedule; onChange: (value: PaySchedule) => void }>) {
  const { frequency, days } = value;
  const [custom, setCustom] = useState(frequency === 'Quincenal' && !USUAL.some((option) => same(option, days)));
  const [texts, setTexts] = useState(() => days.map(String));

  const set = (next: PayFrequency, chosen: number[]) => {
    setTexts(chosen.map(String));
    onChange({ frequency: next, days: chosen });
  };

  function type(index: number, text: string) {
    const next = [...texts];
    next[index] = typeWhole(texts[index] ?? '', text, 31);
    setTexts(next);
    onChange({ frequency, days: asNumbers(next) });
  }

  const input = (index: number, label: string) => (
    <View style={{ flex: 1 }}>
      <Field label={label} value={texts[index] ?? ''} onChangeText={(text) => type(index, text)} keyboardType="number-pad" />
    </View>
  );

  return (
    <View style={{ gap: 10 }}>
      <T w="500">¿Cada cuánto te pagan?</T>
      <Segmented
        value={frequency} onChange={(next) => { setCustom(false); set(next, defaults(next)); }}
        options={[{ value: 'Quincenal', label: 'Quincenal' }, { value: 'Mensual', label: 'Mensual' }, { value: 'Semanal', label: 'Semanal' }]}
      />
      {frequency === 'Quincenal' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {USUAL.map((option) => (
            <Chip
              key={option.join()} label={`El ${option[0]} y el ${option[1]}`} active={!custom && same(option, days)}
              onPress={() => { setCustom(false); set(frequency, option); }}
            />
          ))}
          <Chip label="Otros días" active={custom} onPress={() => setCustom(true)} />
        </View>
      ) : null}
      {frequency === 'Quincenal' && custom ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>{input(0, 'Primer día')}{input(1, 'Segundo día')}</View>
      ) : null}
      {frequency === 'Mensual' ? <View style={{ flexDirection: 'row' }}>{input(0, '¿Qué día del mes?')}</View> : null}
      {frequency === 'Semanal' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {WEEKDAYS.map((label, i) => (
            <Chip key={label} label={label} active={days[0] === i + 1} onPress={() => set(frequency, [i + 1])} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

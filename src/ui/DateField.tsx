import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { longDate, monthName, monthWeeks, shiftMonth, todayLocal } from '../domain/dates';
import { Button, Row, T, useStyles } from './components';
import { useColors } from './ThemeContext';

/** Campo de fecha que abre un calendario. Con `fixedMonth` solo deja elegir días de ese mes. */
export function DateField({ label, value, onChange, fixedMonth }: Readonly<{
  label: string;
  value: string;
  onChange: (date: string) => void;
  fixedMonth?: string;
}>) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7));
  const today = todayLocal();
  const pick = (date: string) => {
    onChange(date);
    setOpen(false);
  };

  return (
    <View style={{ gap: 6 }}>
      <T w="500">{label}</T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${longDate(value)}`}
        onPress={() => { setMonth(value.slice(0, 7)); setOpen(true); }}
        style={[styles.input, { justifyContent: 'center' }]}
      >
        <T size={16}>{longDate(value)}</T>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={local.backdrop}>
          <View style={[local.sheet, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            <Row>
              <Button label="‹" variant="soft" disabled={Boolean(fixedMonth)} onPress={() => setMonth(shiftMonth(month, -1))} />
              <T w="600" size={18}>{monthName(month)} {month.slice(0, 4)}</T>
              <Button label="›" variant="soft" disabled={Boolean(fixedMonth)} onPress={() => setMonth(shiftMonth(month, 1))} />
            </Row>
            <View>
              {/* Una fila por semana: con anchos en porcentaje, el redondeo dejaba caber solo 6 días. */}
              <View style={local.week}>
                {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((day) => (
                  <View key={day} style={local.cell}><T size={13} color={colors.muted}>{day}</T></View>
                ))}
              </View>
              {monthWeeks(month).map((week, row) => (
                <View key={`semana-${month}-${row}`} style={local.week}>
                  {week.map((day, column) => {
                    if (day === null) return <View key={`hueco-${column}`} style={local.cell} />;
                    const date = `${month}-${String(day).padStart(2, '0')}`;
                    const selected = date === value;
                    return (
                      <Pressable
                        key={date}
                        accessibilityRole="button"
                        accessibilityLabel={longDate(date)}
                        accessibilityState={{ selected }}
                        onPress={() => pick(date)}
                        style={local.cell}
                      >
                        <View style={[local.day, selected && { backgroundColor: colors.accent }, date === today && !selected && [local.today, { borderColor: colors.accent }]]}>
                          <T w={selected ? '600' : '400'} size={16} color={selected ? colors.onAccent : colors.text}>{day}</T>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
            <Row>
              <Button label="Cerrar" variant="link" onPress={() => setOpen(false)} />
              <Button label="Hoy" variant="soft" disabled={Boolean(fixedMonth) && !today.startsWith(fixedMonth!)} onPress={() => pick(today)} />
            </Row>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const local = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(35, 26, 69, 0.55)' },
  sheet: { borderRadius: 28, borderWidth: 2, padding: 16, gap: 12 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2 },
});

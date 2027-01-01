import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { monthAgenda, type AgendaItem } from '../../domain/agenda';
import { currentMonth, longDate, monthName, monthWeeks, shiftMonth, todayLocal } from '../../domain/dates';
import { weekdayName } from '../../domain/home';
import { formatMoney } from '../../domain/money';
import { useStore } from '../../state/store';
import { Button, Empty, Row, Screen, SectionTitle, T, useStyles } from '../../ui/components';
import { useColors } from '../../ui/ThemeContext';

export default function Agenda() {
  const store = useStore();
  const colors = useColors();
  const today = todayLocal();
  const [month, setMonth] = useState(currentMonth());
  const [selected, setSelected] = useState(today);
  const agenda = monthAgenda(store, month);
  const money = (cents: number) => formatMoney(cents, store.profile.currencySymbol);

  function move(delta: number) {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelected(next === currentMonth() ? today : `${next}-01`);
  }

  return (
    <Screen
      header={
        <>
          <Row>
            <Button label="‹" variant="header" onPress={() => move(-1)} />
            <T w="600" size={22} color={colors.onHeader} accessibilityRole="header">{monthName(month)} {month.slice(0, 4)}</T>
            <Button label="›" variant="header" onPress={() => move(1)} />
          </Row>
          <T color={colors.onHeader} style={{ textAlign: 'center' }}>
            Entran {money(agenda.incoming)} y salen {money(agenda.fixed)} en pagos fijos
          </T>
        </>
      }
    >
      <MonthGrid month={month} items={agenda.items} selected={selected} onSelect={setSelected} />
      <Legend />
      <DayList date={selected} items={agenda.items.filter((i) => i.date === selected)} />
    </Screen>
  );
}

function MonthGrid({ month, items, selected, onSelect }: Readonly<{
  month: string; items: AgendaItem[]; selected: string; onSelect: (date: string) => void;
}>) {
  const colors = useColors();
  const today = todayLocal();

  function cell(day: number) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    const kinds = new Set(items.filter((i) => i.date === date).map((i) => i.kind));
    let background = kinds.size ? colors.surface : 'transparent';
    let ink = colors.text;
    let tag = '';
    if (kinds.has('pago')) { background = colors.dangerSoft; tag = 'pago'; }
    if (kinds.has('cobro')) { background = colors.lime; ink = colors.onLime; tag = 'cobro'; }
    // El punto avisa que ese día de cobro también hay un pago.
    const mark = tag === 'cobro' && kinds.has('pago') ? '• cobro' : tag;
    let border = 'transparent';
    if (date === today) border = colors.accent;
    if (date === selected) border = colors.text;
    return (
      <Pressable
        key={date}
        accessibilityRole="button"
        accessibilityLabel={tag ? `${longDate(date)}, día de ${tag}` : longDate(date)}
        accessibilityState={{ selected: date === selected }}
        onPress={() => onSelect(date)}
        style={{ flex: 1, height: 48, borderRadius: 14, borderWidth: 2, borderColor: border, backgroundColor: background, alignItems: 'center', justifyContent: 'center' }}
      >
        <T w="500" size={15} color={ink}>{day}</T>
        {tag ? <T size={10} color={ink} maxFontSizeMultiplier={1}>{mark}</T> : null}
      </Pressable>
    );
  }

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((day) => (
          <View key={day} style={{ flex: 1, alignItems: 'center' }}><T size={13} color={colors.muted}>{day}</T></View>
        ))}
      </View>
      {monthWeeks(month).map((week, row) => (
        <View key={`semana-${month}-${row}`} style={{ flexDirection: 'row', gap: 4 }}>
          {week.map((day, column) => (day === null ? <View key={`hueco-${column}`} style={{ flex: 1 }} /> : cell(day)))}
        </View>
      ))}
    </View>
  );
}

function Legend() {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 16 }}>
      {[['Cobro', colors.lime], ['Pago', colors.dangerSoft], ['Con movimientos', colors.surface]].map(([label, color]) => (
        <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: color }} />
          <T size={13}>{label}</T>
        </View>
      ))}
    </View>
  );
}

function DayList({ date, items }: Readonly<{ date: string; items: AgendaItem[] }>) {
  const { profile } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const weekday = weekdayName(date);
  const entra = (item: AgendaItem) => item.kind === 'cobro' || item.kind === 'ingreso';
  return (
    <>
      <SectionTitle title={`${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${Number(date.slice(8, 10))}`} />
      {items.length === 0 ? <Empty text="Nada anotado este día." /> : null}
      <View>
        {items.map((item) => (
          <View key={item.key} style={styles.listRow}>
            <T style={{ flex: 1 }}>{item.title}</T>
            {item.amountCents ? (
              <T w="600" color={entra(item) ? colors.accent : colors.text}>{entra(item) ? '+ ' : ''}{money(item.amountCents)}</T>
            ) : null}
          </View>
        ))}
      </View>
    </>
  );
}

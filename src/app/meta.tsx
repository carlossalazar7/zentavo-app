import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { amountFromCents, parseMoney } from '../domain/money';
import { GOAL_REMINDER_TIMES, savedTimeLabel } from '../domain/reminders';
import { useStore } from '../state/store';
import { askForReminders } from '../ui/askForReminders';
import { Button, Chip, Field, HeaderTitle, Screen } from '../ui/components';
import { closeForm } from '../ui/form';
import { Toggle } from '../ui/Toggle';
import { MoneyField } from '../ui/MoneyField';

export default function GoalForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { profile, goals, change } = useStore();
  const goal = goals.find((g) => g.id === id);
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? amountFromCents(goal.targetCents) : '');
  const [current, setCurrent] = useState(goal ? amountFromCents(goal.currentCents) : '');
  const [reminderTime, setReminderTime] = useState(goal?.reminderTime ?? null);

  async function toggleReminder(on: boolean) {
    if (on && !(await askForReminders())) return;
    setReminderTime(on ? '20:00' : null);
  }

  function save() {
    const targetCents = parseMoney(target);
    if (!name.trim() || !targetCents) return Alert.alert('Faltan datos', 'Escribe el nombre y cuánto quieres juntar.');
    change((r) =>
      r.save('goals', {
        id: goal?.id ?? r.newId(), profileId: profile.id, name: name.trim(), targetCents, currentCents: parseMoney(current) ?? 0,
        reminderTime,
      }),
    );
    closeForm();
  }

  return (
    <Screen header={<HeaderTitle title={goal ? 'Editar meta' : 'Nueva meta'} right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      <Field label="Nombre" placeholder="Fondo de emergencia" value={name} onChangeText={setName} />
      <MoneyField label="Cuánto quieres juntar" value={target} onChangeText={setTarget} />
      <MoneyField label="Cuánto llevas" value={current} onChangeText={setCurrent} />
      <Toggle
        label="Recordármelo cada día" help="Un aviso diario para apartar algo. Se detiene cuando llegas a la meta."
        value={reminderTime !== null} onChange={toggleReminder}
      />
      {reminderTime ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {GOAL_REMINDER_TIMES.map((time) => (
            <Chip key={time} label={savedTimeLabel(time)} active={time === reminderTime} onPress={() => setReminderTime(time)} />
          ))}
        </View>
      ) : null}
      <Button label="Guardar meta" onPress={save} />
      {goal ? (
        <Button label="Borrar meta" variant="danger" onPress={() => { change((r) => r.remove('goals', goal.id)); closeForm(); }} />
      ) : null}
    </Screen>
  );
}

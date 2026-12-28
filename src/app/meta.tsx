import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { parseMoney } from '../domain/money';
import { useStore } from '../state/store';
import { Button, Field, HeaderTitle, Screen } from '../ui/components';
import { closeForm } from '../ui/form';

export default function GoalForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { profile, goals, change } = useStore();
  const goal = goals.find((g) => g.id === id);
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? String(goal.targetCents / 100) : '');
  const [current, setCurrent] = useState(goal ? String(goal.currentCents / 100) : '');

  function save() {
    const targetCents = parseMoney(target);
    if (!name.trim() || !targetCents) return Alert.alert('Faltan datos', 'Escribe el nombre y cuánto quieres juntar.');
    change((r) =>
      r.save('goals', {
        id: goal?.id ?? r.newId(), profileId: profile.id, name: name.trim(), targetCents, currentCents: parseMoney(current) ?? 0,
      }),
    );
    closeForm();
  }

  return (
    <Screen header={<HeaderTitle title={goal ? 'Editar meta' : 'Nueva meta'} right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      <Field label="Nombre" placeholder="Fondo de emergencia" value={name} onChangeText={setName} />
      <Field label="Cuánto quieres juntar" value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
      <Field label="Cuánto llevas" value={current} onChangeText={setCurrent} keyboardType="decimal-pad" />
      <Button label="Guardar meta" onPress={save} />
      {goal ? (
        <Button label="Borrar meta" variant="danger" onPress={() => { change((r) => r.remove('goals', goal.id)); closeForm(); }} />
      ) : null}
    </Screen>
  );
}

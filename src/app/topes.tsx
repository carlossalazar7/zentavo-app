import { useState } from 'react';
import { allCategories } from '../domain/categories';
import { parseMoney } from '../domain/money';
import { useStore } from '../state/store';
import { Button, Field, HeaderTitle, Screen, T } from '../ui/components';
import { closeForm } from '../ui/form';
import { useColors } from '../ui/ThemeContext';

export default function BudgetLimits() {
  const { profile, budgets, categories, change } = useStore();
  const colors = useColors();
  const all = allCategories(categories);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(budgets.map((b) => [b.category, String(b.limitCents / 100)])),
  );

  function save() {
    change((r) => {
      for (const { name } of all) {
        const existing = budgets.find((b) => b.category === name);
        const limitCents = parseMoney(values[name] ?? '') ?? 0;
        if (limitCents > 0) r.save('budgets', { id: existing?.id ?? r.newId(), profileId: profile.id, category: name, limitCents });
        else if (existing) r.remove('budgets', existing.id);
      }
    });
    closeForm();
  }

  return (
    <Screen header={<HeaderTitle title="Topes del mes" right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      <T color={colors.muted}>Deja vacías las categorías que no quieras controlar.</T>
      {all.filter((c) => c.type !== 'Deuda').map((c) => (
        <Field key={c.name} label={c.short} value={values[c.name] ?? ''} onChangeText={(text) => setValues({ ...values, [c.name]: text })} keyboardType="decimal-pad" />
      ))}
      <Button label="Guardar topes" onPress={save} />
    </Screen>
  );
}

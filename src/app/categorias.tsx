import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { CATEGORY_COLORS, categoryNameProblem } from '../domain/categories';
import type { CustomCategory, ExpenseType } from '../domain/types';
import { useStore } from '../state/store';
import { Button, Empty, Field, HeaderTitle, Screen, SectionTitle, Segmented, T, useStyles } from '../ui/components';
import { closeForm } from '../ui/form';
import { useColors } from '../ui/ThemeContext';

const COLOR_NAMES = ['violeta', 'lima', 'rosa', 'celeste', 'naranja', 'verde'];

export default function Categories() {
  const { profile, categories, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const [editing, setEditing] = useState<CustomCategory | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<ExpenseType>('Necesidad');
  const [color, setColor] = useState(CATEGORY_COLORS[0]!);

  function load(category: CustomCategory | null) {
    setEditing(category);
    setName(category?.name ?? '');
    setType(category?.type ?? 'Necesidad');
    setColor(category?.color ?? CATEGORY_COLORS[0]!);
  }

  function save() {
    const problem = categoryNameProblem(name, categories, editing?.id);
    if (problem) return Alert.alert('Revisa el nombre', problem);
    change((r) => r.saveCategory({ id: editing?.id ?? r.newId(), profileId: profile.id, name: name.trim(), type, color }));
    load(null);
  }

  function confirmDelete(category: CustomCategory) {
    Alert.alert(
      `¿Borrar ${category.name}?`, 'Se borra también su tope. Los gastos ya anotados conservan el nombre.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar', style: 'destructive', onPress: () => { change((r) => r.removeCategory(category)); load(null); } },
      ],
    );
  }

  return (
    <Screen header={<HeaderTitle title="Categorías" right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      <View style={[styles.card, { padding: 18, gap: 12 }]}>
        <T w="600" size={18}>{editing ? 'Editar categoría' : 'Nueva categoría'}</T>
        <Field label="Nombre" placeholder="Mascotas" value={name} onChangeText={setName} maxLength={40} style={{ backgroundColor: colors.bg }} />
        <View style={{ backgroundColor: colors.bg, borderRadius: 26 }}>
          <Segmented
            value={type} onChange={setType}
            options={[{ value: 'Necesidad', label: 'Necesidad' }, { value: 'Deseo', label: 'Gusto' }]}
          />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {CATEGORY_COLORS.map((option, index) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityLabel={`Color ${COLOR_NAMES[index]}`}
              accessibilityState={{ selected: option === color }}
              onPress={() => setColor(option)}
              style={{
                width: 44, height: 44, borderRadius: 22, backgroundColor: option,
                borderWidth: option === color ? 4 : 3, borderColor: option === color ? colors.text : colors.bg,
              }}
            />
          ))}
        </View>
        <Button label={editing ? 'Guardar cambios' : 'Crear categoría'} disabled={!name.trim()} onPress={save} />
        {editing ? (
          <>
            <Button label="Borrar categoría" variant="danger" onPress={() => confirmDelete(editing)} />
            <Button label="Cancelar" variant="link" onPress={() => load(null)} />
          </>
        ) : null}
      </View>

      <SectionTitle title="Las tuyas" />
      {categories.length === 0 ? <Empty text="Todavía no has creado ninguna." /> : null}
      <View>
        {categories.map((c) => (
          <View key={c.id} style={[styles.listRow, { justifyContent: 'flex-start', gap: 12 }]}>
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: c.color }} />
            <T w="500" size={16} style={{ flex: 1 }}>{c.name}</T>
            <Button label="Editar" variant="link" size={14} onPress={() => load(c)} />
          </View>
        ))}
      </View>
      <T size={14} color={colors.muted}>Las 13 categorías de siempre siguen disponibles.</T>
    </Screen>
  );
}

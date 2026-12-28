import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { createBackup, parseBackup } from '../domain/backup';
import { CURRENCIES } from '../domain/categories';
import { todayLocal } from '../domain/dates';
import { parseMoney } from '../domain/money';
import type { PayFrequency, Profile } from '../domain/types';
import { pickText, shareText } from '../services/files';
import { useStore } from '../state/store';
import { Button, Chip, Field, HeaderTitle, Screen, SectionTitle, Segmented, T } from '../ui/components';
import { closeForm } from '../ui/form';
import { colors } from '../ui/theme';

export default function Settings() {
  const { profile, profiles, change, repo } = useStore();
  return (
    <Screen header={<HeaderTitle title="Perfil y ajustes" right={<Button label="Listo" variant="lime" size={14} onPress={closeForm} />} />}>
      <SectionTitle title="Tus perfiles" />
      {profiles.map((p) => (
        <Button
          key={p.id} label={p.id === profile.id ? `${p.name} (en uso)` : p.name} variant={p.id === profile.id ? 'lime' : 'soft'}
          onPress={() => change((r) => r.setSetting('active_profile', p.id))}
        />
      ))}
      <NewProfile onCreate={(name) => change((r) => r.setSetting('active_profile', r.createProfile(name).id))} />

      {/* La clave reinicia el formulario al cambiar de perfil. */}
      <Income key={profile.id} profile={profile} onSave={(p) => change((r) => r.saveProfile(p))} />

      <SectionTitle title="Copia de seguridad" />
      <T size={14} color={colors.muted}>Tus datos se guardan solo en este teléfono. Si lo cambias o borras la app, se pierden sin una copia.</T>
      <Button
        label="Guardar una copia de mis datos" variant="soft"
        onPress={() => {
          const backup = createBackup(repo.profiles().map((p) => repo.exportProfile(p)));
          shareText(`zentavo-${todayLocal()}.json`, JSON.stringify(backup), 'application/json').catch(() =>
            Alert.alert('No se pudo compartir', 'Intenta de nuevo.'),
          );
        }}
      />
      <Button
        label="Restaurar o importar de la versión web" variant="soft"
        onPress={async () => {
          try {
            const text = await pickText();
            if (text === null) return;
            const data = parseBackup(text, repo.newId);
            change((r) => {
              r.importData(data);
              r.setSetting('active_profile', data[0]!.profile.id);
            });
            Alert.alert('Listo', `Se importaron ${data.length} perfiles. Tus datos anteriores siguen ahí.`);
          } catch (error) {
            Alert.alert('No se pudo importar', error instanceof Error ? error.message : 'Archivo no válido.');
          }
        }}
      />

      <Button label="Políticas y privacidad" variant="outline" onPress={() => router.push('/privacidad')} />

      <View style={{ gap: 4 }}>
        <Button
          label="Vaciar este perfil" variant="danger"
          onPress={() => confirm('¿Vaciar este perfil?', `Se borran los gastos, deudas y metas de ${profile.name}.`, () => change((r) => r.clearProfile(profile.id)))}
        />
        <Button
          label="Borrar todo" variant="danger"
          onPress={() => confirm('¿Borrar todo?', 'Se borran todos los perfiles de este teléfono. No se puede deshacer.', () => change((r) => r.wipeAll()))}
        />
      </View>
    </Screen>
  );
}

function confirm(title: string, message: string, action: () => void) {
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Borrar', style: 'destructive', onPress: action },
  ]);
}

function NewProfile({ onCreate }: { onCreate: (name: string) => void }) {
  const [name, setName] = useState<string | null>(null);
  if (name === null) return <Button label="+ Nuevo perfil" variant="outline" onPress={() => setName('')} />;
  return (
    <>
      <Field label="Nombre del perfil" placeholder="Negocio" value={name} onChangeText={setName} autoFocus />
      <Button label="Crear perfil" variant="violet" disabled={!name.trim()} onPress={() => { onCreate(name.trim()); setName(null); }} />
    </>
  );
}

function Income({ profile, onSave }: { profile: Profile; onSave: (profile: Profile) => void }) {
  const [salary, setSalary] = useState(profile.salaryCents ? String(profile.salaryCents / 100) : '');
  const [extra, setExtra] = useState(profile.extraIncomeCents ? String(profile.extraIncomeCents / 100) : '');
  const [frequency, setFrequency] = useState<PayFrequency>(profile.payFrequency);
  const [currency, setCurrency] = useState(profile.currency);

  function save() {
    const selected = CURRENCIES.find((c) => c.code === currency);
    onSave({
      ...profile, salaryCents: parseMoney(salary) ?? 0, extraIncomeCents: parseMoney(extra) ?? 0,
      payFrequency: frequency, currency, currencySymbol: selected?.symbol ?? profile.currencySymbol,
    });
    Alert.alert('Guardado', 'Tus ingresos se actualizaron.');
  }

  return (
    <>
      <SectionTitle title="Ingresos" />
      <Field label="Sueldo neto al mes" value={salary} onChangeText={setSalary} keyboardType="decimal-pad" />
      <Field label="Ingresos extra al mes" value={extra} onChangeText={setExtra} keyboardType="decimal-pad" />
      <T w="500">Te pagan</T>
      <Segmented
        value={frequency} onChange={setFrequency}
        options={[{ value: 'Mensual', label: 'Mensual' }, { value: 'Quincenal', label: 'Quincenal' }, { value: 'Semanal', label: 'Semanal' }]}
      />
      <T w="500">Moneda</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CURRENCIES.map((c) => <Chip key={c.code} label={`${c.code} ${c.symbol}`} active={c.code === currency} onPress={() => setCurrency(c.code)} />)}
      </View>
      <Button label="Guardar cambios" onPress={save} />
    </>
  );
}

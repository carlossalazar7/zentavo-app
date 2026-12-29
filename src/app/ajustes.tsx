import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { CURRENCIES } from '../domain/categories';
import { parseMoney } from '../domain/money';
import type { PayFrequency, Profile } from '../domain/types';
import { exportBackup, importBackup } from '../services/backup';
import { authenticate, canLock } from '../services/lock';
import { allowReminders } from '../services/reminders';
import { useStore } from '../state/store';
import { Button, Chip, Field, HeaderTitle, Row, Screen, SectionTitle, Segmented, T } from '../ui/components';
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
      <ProfileName
        key={`nombre-${profile.id}`} profile={profile}
        onRename={(name) => change((r) => r.saveProfile({ ...profile, name }))}
        onDelete={profiles.length > 1 ? () => confirm(
          `¿Borrar el perfil ${profile.name}?`, 'Se borran el perfil y todo lo que anotaste en él. No se puede deshacer.',
          () => change((r) => { r.deleteProfile(profile.id); r.setSetting('active_profile', r.profiles()[0]!.id); }),
        ) : undefined}
      />

      {/* La clave reinicia el formulario al cambiar de perfil. */}
      <Income key={profile.id} profile={profile} onSave={(p) => change((r) => r.saveProfile(p))} />

      <SectionTitle title="Avisos y seguridad" />
      <Toggle
        label="Avisarme antes de pagar" help="Un aviso a las 9:00 del día anterior, para las deudas con día de pago."
        value={repo.setting('reminders') === 'on'}
        onChange={async (on) => {
          if (on && !(await allowReminders())) {
            return Alert.alert('Faltan las notificaciones', 'Activa las notificaciones de Zentavo en los ajustes del teléfono.');
          }
          change((r) => r.setSetting('reminders', on ? 'on' : 'off'));
        }}
      />
      <Toggle
        label="Bloquear la app" help="Pide tu huella o el PIN del teléfono, y oculta la app en las capturas de pantalla y en las apps recientes."
        value={repo.setting('lock') === 'on'}
        onChange={async (on) => {
          if (on && !(await canLock())) {
            return Alert.alert('Falta un bloqueo', 'Primero pon huella, PIN o patrón en los ajustes del teléfono.');
          }
          if (await authenticate()) change((r) => r.setSetting('lock', on ? 'on' : 'off'));
        }}
      />

      <SectionTitle title="Copia de seguridad" />
      <T size={14} color={colors.muted}>Tus datos se guardan solo en este teléfono. Si lo cambias o borras la app, se pierden sin una copia.</T>
      <Button label="Guardar una copia de mis datos" variant="soft" onPress={() => exportBackup(repo, change)} />
      <Button label="Restaurar o importar de la versión web" variant="soft" onPress={() => importBackup(repo, change)} />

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

function Toggle({ label, help, value, onChange }: Readonly<{
  label: string; help: string; value: boolean; onChange: (value: boolean) => void;
}>) {
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <T w="500">{label}</T>
        <T size={13} color={colors.muted}>{help}</T>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.violet }} thumbColor={colors.white} />
    </Row>
  );
}

function confirm(title: string, message: string, action: () => void) {
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Borrar', style: 'destructive', onPress: action },
  ]);
}

function NewProfile({ onCreate }: Readonly<{ onCreate: (name: string) => void }>) {
  const [name, setName] = useState<string | null>(null);
  if (name === null) return <Button label="+ Nuevo perfil" variant="outline" onPress={() => setName('')} />;
  return (
    <>
      <Field label="Nombre del perfil" placeholder="Negocio" value={name} onChangeText={setName} autoFocus />
      <Button label="Crear perfil" variant="violet" disabled={!name.trim()} onPress={() => { onCreate(name.trim()); setName(null); }} />
    </>
  );
}

function ProfileName({ profile, onRename, onDelete }: Readonly<{
  profile: Profile; onRename: (name: string) => void; onDelete?: () => void;
}>) {
  const [name, setName] = useState(profile.name);
  const changed = name.trim() !== '' && name.trim() !== profile.name;
  return (
    <>
      <Field label="Nombre del perfil en uso" value={name} onChangeText={setName} />
      {changed ? <Button label="Guardar nombre" variant="violet" onPress={() => onRename(name.trim())} /> : null}
      {onDelete ? <Button label="Borrar este perfil" variant="danger" onPress={onDelete} /> : null}
    </>
  );
}

function Income({ profile, onSave }: Readonly<{ profile: Profile; onSave: (profile: Profile) => void }>) {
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

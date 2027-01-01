import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { CURRENCIES } from '../domain/categories';
import { amountFromCents, parseMoney } from '../domain/money';
import { paySchedule } from '../domain/paydays';
import type { Profile } from '../domain/types';
import { exportBackup, importBackup } from '../services/backup';
import { authenticate, canLock } from '../services/lock';
import { useStore } from '../state/store';
import { Button, Chip, Field, HeaderTitle, Screen, SectionTitle, Segmented, T } from '../ui/components';
import { closeForm } from '../ui/form';
import { themePreference } from '../ui/theme';
import { useColors } from '../ui/ThemeContext';
import { Toggle } from '../ui/Toggle';
import { MoneyField } from '../ui/MoneyField';
import { PayDaysField, payDaysProblem } from '../ui/PayDaysField';

export default function Settings() {
  const { profile, profiles, change, repo } = useStore();
  const colors = useColors();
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

      <Button label="Anotar un ingreso suelto" variant="soft" onPress={() => router.push('/ingreso')} />
      <Button label="Mis categorías" variant="soft" onPress={() => router.push('/categorias')} />

      <SectionTitle title="Apariencia" />
      <Segmented
        value={themePreference(repo.setting('theme'))} onChange={(value) => change((r) => r.setSetting('theme', value))}
        options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }, { value: 'system', label: 'Del teléfono' }]}
      />

      <SectionTitle title="Avisos y seguridad" />
      <Button label="Avisos y recordatorios" variant="soft" onPress={() => router.push('/avisos')} />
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
          onPress={() => confirm('¿Vaciar este perfil?', `Se borra todo lo que anotaste en ${profile.name}.`, () => change((r) => r.clearProfile(profile.id)))}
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
  const [salary, setSalary] = useState(profile.salaryCents ? amountFromCents(profile.salaryCents) : '');
  const [extra, setExtra] = useState(profile.extraIncomeCents ? amountFromCents(profile.extraIncomeCents) : '');
  const [schedule, setSchedule] = useState(() => paySchedule(profile));
  const [currency, setCurrency] = useState(profile.currency);

  function save() {
    const problem = payDaysProblem(schedule);
    if (problem) return Alert.alert('Revisa tus días de pago', problem);
    const selected = CURRENCIES.find((c) => c.code === currency);
    onSave({
      ...profile, salaryCents: parseMoney(salary) ?? 0, extraIncomeCents: parseMoney(extra) ?? 0,
      payFrequency: schedule.frequency, payDays: schedule.days, currency, currencySymbol: selected?.symbol ?? profile.currencySymbol,
    });
    Alert.alert('Guardado', 'Tus ingresos se actualizaron.');
  }

  return (
    <>
      <SectionTitle title="Ingresos" />
      <MoneyField label="Sueldo neto al mes" hint="Lo de todo el mes: la app lo reparte entre tus pagos." value={salary} onChangeText={setSalary} symbol={CURRENCIES.find((c) => c.code === currency)?.symbol} />
      <MoneyField label="Ingresos extra al mes" value={extra} onChangeText={setExtra} symbol={CURRENCIES.find((c) => c.code === currency)?.symbol} />
      <PayDaysField value={schedule} onChange={setSchedule} />
      <T w="500">Moneda</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CURRENCIES.map((c) => <Chip key={c.code} label={`${c.code} ${c.symbol}`} active={c.code === currency} onPress={() => setCurrency(c.code)} />)}
      </View>
      <Button label="Guardar cambios" onPress={save} />
    </>
  );
}

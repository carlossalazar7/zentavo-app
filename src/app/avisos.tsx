import { useState } from 'react';
import { Alert, View } from 'react-native';
import { timeLabel } from '../domain/reminders';
import { allowReminders, DAILY_TEXT, dailySettings } from '../services/reminders';
import { useStore } from '../state/store';
import { Button, Chip, HeaderTitle, Row, Screen, SectionTitle, T, useStyles } from '../ui/components';
import { closeForm } from '../ui/form';
import { useColors } from '../ui/ThemeContext';
import { Toggle } from '../ui/Toggle';

const PRESETS = [
  { label: 'Mediodía', time: '12:00' },
  { label: 'Noche', time: '20:00' },
];

export default function Notices() {
  const { repo, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const { enabled, hour, minute, onlyIfEmpty } = dailySettings(repo);
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const [custom, setCustom] = useState(!PRESETS.some((p) => p.time === time));

  const set = (key: string, value: string) => change((r) => r.setSetting(key, value));
  const setTime = (h: number, m: number) => set('daily_time', `${String((h + 24) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`);

  /** Encender un aviso pide permiso de notificaciones la primera vez. */
  async function turn(key: string, on: boolean) {
    if (on && !(await allowReminders())) {
      return Alert.alert('Faltan las notificaciones', 'Activa las notificaciones de Zentavo en los ajustes del teléfono.');
    }
    set(key, on ? 'on' : 'off');
  }

  return (
    <Screen header={<HeaderTitle title="Avisos" right={<Button label="Listo" variant="lime" size={14} onPress={closeForm} />} />}>
      <View style={[styles.card, { padding: 18, gap: 14 }]}>
        <Toggle label="Recordarme anotar gastos" help="Un aviso al día, a tu hora" value={enabled} onChange={(on) => turn('daily', on)} />
        {enabled ? (
          <>
            <T w="700" size={48} style={{ textAlign: 'center' }}>{timeLabel(hour, minute)}</T>
            <Row style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              {PRESETS.map((preset) => (
                <Chip
                  key={preset.time} label={preset.label} active={!custom && preset.time === time}
                  onPress={() => { setCustom(false); set('daily_time', preset.time); }}
                />
              ))}
              <Chip label="Otra hora" active={custom} onPress={() => setCustom(true)} />
            </Row>
            {custom ? (
              <>
                <Row>
                  <Button label="− 1 hora" variant="outline" size={14} style={{ flex: 1 }} onPress={() => setTime(hour - 1, minute)} />
                  <Button label="+ 1 hora" variant="outline" size={14} style={{ flex: 1 }} onPress={() => setTime(hour + 1, minute)} />
                </Row>
                <Row style={{ justifyContent: 'center' }}>
                  {[0, 15, 30, 45].map((m) => (
                    <Chip key={m} label={`:${String(m).padStart(2, '0')}`} active={m === minute} onPress={() => setTime(hour, m)} />
                  ))}
                </Row>
              </>
            ) : null}
            <Toggle label="Solo si no he anotado nada hoy" value={onlyIfEmpty} onChange={(on) => set('daily_only_empty', on ? 'on' : 'off')} />
          </>
        ) : null}
      </View>

      {enabled ? (
        <>
          <SectionTitle title="Así se verá" />
          <View style={[styles.card, { padding: 18, gap: 4 }]}>
            <T size={13} color={colors.muted}>Zentavo, {timeLabel(hour, minute)}</T>
            <T w="600" size={17}>{DAILY_TEXT.title}</T>
            <T size={14}>{DAILY_TEXT.body}</T>
          </View>
        </>
      ) : null}

      <SectionTitle title="Pagos" />
      <Toggle
        label="Avisarme antes de pagar" help="Un aviso a las 9:00 del día anterior, para las deudas con día de pago."
        value={repo.setting('reminders') === 'on'} onChange={(on) => turn('reminders', on)}
      />
    </Screen>
  );
}

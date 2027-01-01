import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { CURRENCIES } from '../domain/categories';
import { parseMoney } from '../domain/money';
import { paySchedule } from '../domain/paydays';
import { importBackup } from '../services/backup';
import { useStore } from '../state/store';
import { Button, Chip, Screen, T } from '../ui/components';
import { MoneyField } from '../ui/MoneyField';
import { PayDaysField, payDaysProblem } from '../ui/PayDaysField';
import { useColors } from '../ui/ThemeContext';

// Primera pantalla de una instalación nueva: de qué trata la app y el único dato que necesita para empezar.
export default function Welcome() {
  const { profile, change, repo } = useStore();
  const colors = useColors();
  const [salary, setSalary] = useState('');
  const [currency, setCurrency] = useState(profile.currency);
  const [schedule, setSchedule] = useState(() => paySchedule(profile));

  const finish = (salaryCents: number) => {
    const problem = payDaysProblem(schedule);
    if (problem) return Alert.alert('Revisa tus días de pago', problem);
    change((r) => {
      const selected = CURRENCIES.find((c) => c.code === currency);
      r.saveProfile({ ...profile, salaryCents, payFrequency: schedule.frequency, payDays: schedule.days, currency, currencySymbol: selected?.symbol ?? profile.currencySymbol });
      r.setSetting('onboarded', 'yes');
    });
    router.replace('/');
  };

  return (
    <Screen
      header={
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Image source={require('../../assets/splash-icon.png')} style={{ width: 150, height: 150 }} />
          <T w="700" size={44} color={colors.onHeader} accessibilityRole="header">zentavo</T>
          <T size={18} color={colors.onHeader}>Tus centavos, en calma</T>
        </View>
      }
    >
      <T size={17}>Anota lo que gastas y te digo cuánto puedes gastar hoy. No necesitas cuenta: tus datos se quedan en este teléfono.</T>
      <MoneyField
        label="¿Cuánto ganas al mes?" value={salary} onChangeText={setSalary} hint="Hasta 9 dígitos y 2 decimales"
        symbol={CURRENCIES.find((c) => c.code === currency)?.symbol}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CURRENCIES.map((c) => <Chip key={c.code} label={`${c.code} ${c.symbol}`} active={c.code === currency} onPress={() => setCurrency(c.code)} />)}
      </View>
      <PayDaysField value={schedule} onChange={setSchedule} />
      <Button label="Empezar" size={18} style={{ minHeight: 56 }} disabled={!parseMoney(salary)} onPress={() => finish(parseMoney(salary) ?? 0)} />
      <Button label="Lo anoto después" variant="link" onPress={() => finish(0)} />
      <Button
        label="Ya tengo una copia de seguridad" variant="outline"
        onPress={async () => {
          if (await importBackup(repo, change)) {
            change((r) => r.setSetting('onboarded', 'yes'));
            router.replace('/');
          }
        }}
      />
      <Button label="Políticas y privacidad" variant="link" onPress={() => router.push('/privacidad')} />
    </Screen>
  );
}

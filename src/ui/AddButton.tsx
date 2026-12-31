import { router } from 'expo-router';
import { View } from 'react-native';
import { Button } from './components';

export function AddExpenseButton({ withIncome }: Readonly<{ withIncome?: boolean }>) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 20, paddingVertical: 10 }}>
      {withIncome ? (
        <Button label="+ Ingreso" variant="outline" size={16} onPress={() => router.push('/ingreso')} style={{ minHeight: 56 }} />
      ) : null}
      <Button label="+ Anotar gasto" size={17} onPress={() => router.push('/anotar')} style={{ minHeight: 56, paddingHorizontal: 28 }} />
    </View>
  );
}

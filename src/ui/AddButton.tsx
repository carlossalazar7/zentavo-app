import { router } from 'expo-router';
import { View } from 'react-native';
import { Button } from './components';

export function AddExpenseButton() {
  return (
    <View style={{ alignItems: 'flex-end', paddingHorizontal: 20, paddingVertical: 10 }}>
      <Button label="+ Anotar gasto" size={17} onPress={() => router.push('/anotar')} style={{ minHeight: 56, paddingHorizontal: 28 }} />
    </View>
  );
}

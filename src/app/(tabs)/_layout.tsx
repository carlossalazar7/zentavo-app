import { Tabs } from 'expo-router';
import { BottomBar } from '../../ui/BottomBar';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <BottomBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="gastos" />
      <Tabs.Screen name="deudas" />
      <Tabs.Screen name="ahorro" />
      <Tabs.Screen name="agenda" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="asesor" />
    </Tabs>
  );
}

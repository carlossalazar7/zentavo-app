import {
  Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts,
} from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { syncReminders } from '../services/reminders';
import { StoreProvider, useStore } from '../state/store';
import { LockGate } from '../ui/LockGate';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" />
        <ReminderSync />
        <LockGate>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="anotar" options={{ presentation: 'modal' }} />
          </Stack>
        </LockGate>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

// Al abrir la app y después de cada cambio, los avisos de pago se vuelven a programar.
function ReminderSync() {
  const store = useStore();
  useEffect(() => {
    void syncReminders(store.repo);
  }, [store]);
  return null;
}

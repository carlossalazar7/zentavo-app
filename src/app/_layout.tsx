import {
  Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts,
} from '@expo-google-fonts/fredoka';
import { router, Stack, useRootNavigationState } from 'expo-router';
import { useLastNotificationResponse } from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { syncReminders } from '../services/reminders';
import { StoreProvider, useStore } from '../state/store';
import { LockGate } from '../ui/LockGate';
import { ThemeProvider, useColors } from '../ui/ThemeContext';
import { syncWidgets } from '../widget/sync';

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
        <ThemeProvider>
          <StatusBar style="light" />
          <BackgroundSync />
          <NotificationOpener />
          <LockGate>
            <Screens />
          </LockGate>
        </ThemeProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

function Screens() {
  const colors = useColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="anotar" options={{ presentation: 'modal' }} />
      <Stack.Screen name="ingreso" options={{ presentation: 'modal' }} />
      <Stack.Screen name="apartar" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

// Al abrir la app y después de cada cambio se reprograman los avisos y se actualiza el widget.
function BackgroundSync() {
  const store = useStore();
  useEffect(() => {
    void syncReminders(store.repo);
    void syncWidgets(store.repo);
  }, [store]);
  return null;
}

// Tocar el recordatorio diario lleva directo a anotar.
function NotificationOpener() {
  const response = useLastNotificationResponse();
  const ready = Boolean(useRootNavigationState()?.key);
  const screen = response?.notification.request.content.data?.screen;
  const id = response?.notification.request.identifier;
  useEffect(() => {
    if (ready && screen === 'anotar') router.push('/anotar');
  }, [ready, screen, id]);
  return null;
}

import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, Image, Modal, View } from 'react-native';
import { authenticate } from '../services/lock';
import { useStore } from '../state/store';
import { Button, T } from './components';
import { useColors } from './ThemeContext';

const GRACE_MS = 30_000; // salir un momento (compartir un archivo, por ejemplo) no vuelve a pedir la huella

/** Si el bloqueo está activado, tapa la app hasta que la persona se identifique. */
export function LockGate({ children }: Readonly<{ children: ReactNode }>) {
  const { repo } = useStore();
  const colors = useColors();
  const [locked, setLocked] = useState(() => repo.setting('lock') === 'on');
  const busy = useRef(false);
  const leftAt = useRef<number | null>(null);
  const lockOn = repo.setting('lock') === 'on';

  // Con el bloqueo activado, los montos no salen en capturas ni en la lista de apps recientes.
  useEffect(() => {
    const change = lockOn ? preventScreenCaptureAsync() : allowScreenCaptureAsync();
    change.catch((error) => console.warn('No se pudo cambiar la protección de pantalla', error));
  }, [lockOn]);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (await authenticate()) setLocked(false);
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (locked) void unlock();
  }, [locked, unlock]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (busy.current) return; // el propio diálogo de huella puede pausar la app
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active' && leftAt.current !== null) {
        if (repo.setting('lock') === 'on' && Date.now() - leftAt.current > GRACE_MS) setLocked(true);
        leftAt.current = null;
      }
    });
    return () => subscription.remove();
  }, [repo]);

  return (
    <>
      {children}
      <Modal visible={locked} onRequestClose={() => BackHandler.exitApp()}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: colors.header }}>
          <Image source={require('../../assets/splash-icon.png')} style={{ width: 180, height: 180 }} />
          <T w="600" size={24} color={colors.onHeader}>Zentavo está bloqueado</T>
          <Button label="Desbloquear" variant="lime" size={18} onPress={unlock} />
        </View>
      </Modal>
    </>
  );
}

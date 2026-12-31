import { Alert } from 'react-native';
import { allowReminders } from '../services/reminders';

/** Pide permiso para notificar; si no lo hay, explica cómo activarlo. */
export async function askForReminders(): Promise<boolean> {
  try {
    const allowed = await allowReminders();
    if (!allowed) Alert.alert('Faltan las notificaciones', 'Activa las notificaciones de Zentavo en los ajustes del teléfono.');
    return allowed;
  } catch (error) {
    // Expo Go 58 en Android falla al crear canales: https://github.com/expo/expo/issues/53907
    console.warn('No se pudieron activar los avisos', error);
    Alert.alert('No se pudieron activar los avisos', 'Este teléfono no dejó preparar las notificaciones.');
    return false;
  }
}

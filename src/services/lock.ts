import * as LocalAuthentication from 'expo-local-authentication';

/** El teléfono tiene huella, rostro, PIN o patrón. */
export async function canLock(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

export async function authenticate(): Promise<boolean> {
  // Si la persona quitó el bloqueo de su teléfono, no se la deja fuera de sus datos.
  if (!(await canLock())) return true;
  const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Desbloquear Zentavo', cancelLabel: 'Cancelar' });
  return result.success;
}

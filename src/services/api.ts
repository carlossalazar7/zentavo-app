import { Alert } from 'react-native';
import type { Repository } from '../data/repository';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

/** La IA cuesta dinero por uso: está apagada hasta que se publique con EXPO_PUBLIC_ENABLE_AI=true. */
export const aiEnabled = process.env.EXPO_PUBLIC_ENABLE_AI === 'true';
export const advisorEnabled = aiEnabled && process.env.EXPO_PUBLIC_ENABLE_ADVISOR !== 'false';

/** Pide permiso una vez antes de enviar datos a una IA de terceros (lo exigen las tiendas). */
function consent(repo: Repository): Promise<boolean> {
  if (repo.setting('ai_consent') === 'yes') return Promise.resolve(true);
  return new Promise((resolve) => {
    Alert.alert(
      'Usar la IA',
      'Para responder, Zentavo envía a su servidor y a Google Gemini lo que escribas, la foto del ticket o tus montos de ingresos, gastos y deudas.',
      [
        { text: 'Ahora no', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Permitir',
          onPress: () => {
            repo.setSetting('ai_consent', 'yes');
            resolve(true);
          },
        },
      ],
      { cancelable: false },
    );
  });
}

export async function askAi<R>(repo: Repository, endpoint: string, body: object): Promise<R> {
  if (!aiEnabled || !API_URL) throw new Error('La IA aún no está disponible en esta versión.');
  if (!(await consent(repo))) throw new Error('No se envió nada.');
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/ai/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('No hay conexión. La IA necesita internet.');
  }
  const data = (await response.json().catch(() => ({}))) as R & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'La IA no respondió. Intenta de nuevo.');
  return data;
}

export async function reportAnswer(content: string): Promise<void> {
  if (!API_URL) return;
  const response = await fetch(`${API_URL}/api/ai/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!response.ok) throw new Error('No se pudo enviar el reporte.');
}

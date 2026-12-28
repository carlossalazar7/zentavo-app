import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** Guarda el texto en un archivo temporal y abre el menú de compartir del teléfono. */
export async function shareText(name: string, content: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export async function pickText(): Promise<string | null> {
  const result = await getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'] });
  if (result.canceled || !result.assets[0]) return null;
  return new File(result.assets[0].uri).text();
}

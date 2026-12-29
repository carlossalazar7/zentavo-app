import { Alert } from 'react-native';
import type { Repository } from '../data/repository';
import { createBackup, parseBackup } from '../domain/backup';
import { todayLocal } from '../domain/dates';
import { pickText, shareText } from './files';

export async function exportBackup(repo: Repository, change: (action: (repo: Repository) => void) => void) {
  const backup = createBackup(repo.profiles().map((p) => repo.exportProfile(p)));
  try {
    await shareText(`zentavo-${todayLocal()}.json`, JSON.stringify(backup), 'application/json');
    change((r) => r.setSetting('last_backup', todayLocal()));
  } catch {
    Alert.alert('No se pudo compartir', 'Intenta de nuevo.');
  }
}

/** Devuelve true si se importó algo. */
export async function importBackup(repo: Repository, change: (action: (repo: Repository) => void) => void) {
  try {
    const text = await pickText();
    if (text === null) return false;
    const data = parseBackup(text, repo.newId);
    change((r) => {
      r.importData(data);
      r.setSetting('active_profile', data[0]!.profile.id);
    });
    Alert.alert('Listo', `Se importaron ${data.length} perfiles. Tus datos anteriores siguen ahí.`);
    return true;
  } catch (error) {
    Alert.alert('No se pudo importar', error instanceof Error ? error.message : 'Archivo no válido.');
    return false;
  }
}

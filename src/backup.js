// Backup to a file the user can save anywhere (iCloud Drive, Google Drive, WhatsApp…), and restore from it.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { makeBackup, isValidBackup } from './storage';
import { dateKey } from './calc';

export async function exportBackup(state) {
  const file = new File(Paths.cache, `EverydayPlanner-backup-${dateKey()}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(makeBackup(state));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this phone.');
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Save your Everyday Planner backup',
  });
}

/** Lets the user pick a backup file. Returns the saved app data, or null if cancelled. Throws if invalid. */
export async function pickBackup() {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'public.json', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets || !res.assets.length) return null;
  const text = await new File(res.assets[0].uri).text();
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error("That file isn't an Everyday Planner backup.");
  }
  if (!isValidBackup(obj)) throw new Error("That file isn't an Everyday Planner backup.");
  return obj.data;
}

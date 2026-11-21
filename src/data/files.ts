import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';

export async function exportBackup(text: string) {
  const file = new File(Paths.cache, 'habit-cash-backup.json'); file.write(text);
  if (!await Sharing.isAvailableAsync()) throw Error('File sharing is unavailable on this device.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}
export async function pickBackup(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
  if (result.canceled) return null;
  if ((result.assets[0].size ?? 0) > 20_000_000) throw Error('Backup exceeds 20 MB.');
  return new File(result.assets[0].uri).text();
}

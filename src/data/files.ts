import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import type { RefObject } from 'react';
import type { View } from 'react-native';

export async function exportBackup(text: string) {
  const file = new File(Paths.cache, '2027-tracker-backup.json'); file.write(text);
  if (!await Sharing.isAvailableAsync()) throw Error('File sharing is unavailable on this device.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}
export async function pickBackup(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
  if (result.canceled) return null;
  if ((result.assets[0].size ?? 0) > 20_000_000) throw Error('Backup exceeds 20 MB.');
  return new File(result.assets[0].uri).text();
}
export async function shareImage(_svg: string, view: RefObject<View | null>) {
  if (!await Sharing.isAvailableAsync()) throw Error('Image sharing is unavailable on this device.');
  const uri = await captureRef(view, { format: 'png', quality: 1, width: 1120, height: 900 });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}

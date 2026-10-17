import type { RefObject } from 'react';
import type { View } from 'react-native';
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportBackup(text: string) { download(new Blob([text], { type: 'application/json' }), '2027-tracker-backup.json'); }
export async function pickBackup(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.oncancel = () => resolve(null);
    input.onchange = async () => { try { const file = input.files?.[0]; if (!file) return resolve(null); if (file.size > 20_000_000) throw Error('Backup exceeds 20 MB.'); resolve(await file.text()); } catch (e) { reject(e); } };
    input.click();
  });
}
export async function shareImage(svg: string, _view: RefObject<View | null>) {
  const image = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(Error('Image export failed. Please retry.')); image.src = url; });
    const canvas = document.createElement('canvas'); canvas.width = 1120; canvas.height = 900;
    canvas.getContext('2d')!.drawImage(image, 0, 0, 1120, 900);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG export failed.')), 'image/png'));
    download(blob, '2027-fictional-stock.png');
  } finally { URL.revokeObjectURL(url); }
}

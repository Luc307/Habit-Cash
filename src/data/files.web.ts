function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportBackup(text: string) { download(new Blob([text], { type: 'application/json' }), 'habit-cash-backup.json'); }
export async function pickBackup(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.oncancel = () => resolve(null);
    input.onchange = async () => { try { const file = input.files?.[0]; if (!file) return resolve(null); if (file.size > 20_000_000) throw Error('Backup exceeds 20 MB.'); resolve(await file.text()); } catch (e) { reject(e); } };
    input.click();
  });
}

import { DatabaseSync, backup } from 'node:sqlite';
import { mkdir, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';

process.umask(0o077);
const directory = '/var/lib/tracker/backups';
await mkdir(directory, { recursive: true, mode: 0o700 });
const filename = `competitive-${new Date().toISOString().replaceAll(/[:.]/g, '-')}.sqlite`;
const database = new DatabaseSync('/var/lib/tracker/competitive.sqlite', { readOnly: true });
try {
  await backup(database, join(directory, filename));
} finally {
  database.close();
}
const snapshot = new DatabaseSync(join(directory, filename));
try {
  // A standalone backup should not need WAL sidecar files when copied elsewhere.
  snapshot.exec('PRAGMA journal_mode=DELETE');
  if (snapshot.prepare('PRAGMA quick_check').get().quick_check !== 'ok') {
    throw new Error('Backup integrity check failed. Existing backups are preserved.');
  }
} finally {
  snapshot.close();
}
const files = (await readdir(directory))
  .filter(file => /^competitive-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.sqlite$/.test(file))
  .sort().reverse();
for (const file of files.slice(7)) await unlink(join(directory, file));
console.log(`Backup verified: ${filename}`);

import { DatabaseSync, backup } from 'node:sqlite';
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

process.umask(0o077);
const execFileAsync = promisify(execFile);
const directory = process.env.COMPETITIVE_BACKUP_DIR ?? '/var/lib/tracker/backups';
const databasePath = process.env.COMPETITIVE_DB ?? '/var/lib/tracker/competitive.sqlite';
const statusPath = process.env.COMPETITIVE_BACKUP_STATUS ?? join(directory, 'last-success');
const prefixName = process.env.BACKUP_PREFIX ?? 'competitive';
if (!['competitive', 'waitlist'].includes(prefixName)) throw new Error('Invalid backup prefix.');
await mkdir(directory, { recursive: true, mode: 0o700 });
const filename = `${prefixName}-${new Date().toISOString().replaceAll(/[:.]/g, '-')}.sqlite`;
const path = join(directory, filename);
const database = new DatabaseSync(databasePath, { readOnly: true });
try {
  await backup(database, path);
} finally {
  database.close();
}
const snapshot = new DatabaseSync(path);
try {
  // A standalone backup should not need WAL sidecar files when copied elsewhere.
  snapshot.exec('PRAGMA journal_mode=DELETE');
  if (snapshot.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' || snapshot.prepare('PRAGMA foreign_key_check').all().length) {
    throw new Error('Backup integrity check failed. Existing backups are preserved.');
  }
} finally {
  snapshot.close();
}
const files = (await readdir(directory))
  .filter(file => new RegExp(`^${prefixName}-\\d{4}-\\d{2}-\\d{2}T\\d{2}-\\d{2}-\\d{2}-\\d{3}Z\\.sqlite$`).test(file))
  .sort().reverse();
// Enforce age as well as count, including after a long interruption in backups.
const cutoffLocal = Date.now() - 7 * 86400000;
function timestamp(file) {
  const stamp = file.match(/(?:competitive|waitlist)-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.sqlite$/);
  return stamp ? Date.parse(`${stamp[1]}T${stamp[2]}:${stamp[3]}:${stamp[4]}.${stamp[5]}Z`) : Infinity;
}
for (const [index, file] of files.entries()) if (index >= 7 || timestamp(file) < cutoffLocal) await unlink(join(directory, file));

const namespace = process.env.OCI_BACKUP_NAMESPACE;
const bucket = process.env.OCI_BACKUP_BUCKET;
const region = process.env.OCI_BACKUP_REGION;
if ([namespace, bucket, region].some(Boolean) && ![namespace, bucket, region].every(Boolean)) {
  throw new Error('Set OCI_BACKUP_NAMESPACE, OCI_BACKUP_BUCKET and OCI_BACKUP_REGION together.');
}
if (namespace && bucket && region) {
  const auth = ['--auth', 'instance_principal', '--region', region];
  const prefix = prefixName === 'competitive' ? 'tracker/' : 'waitlist/';
  const { stdout: bucketOutput } = await execFileAsync('oci', ['os', 'bucket', 'get', '--namespace', namespace, '--bucket-name', bucket, ...auth], { timeout: 120000 });
  const bucketData = JSON.parse(bucketOutput).data;
  const publicAccess = bucketData['public-access-type'] ?? bucketData.publicAccessType;
  if (publicAccess !== 'NoPublicAccess') throw new Error('OCI backup bucket must be private.');
  if (bucketData.versioning !== 'Disabled') throw new Error('OCI backup bucket versioning must be disabled for 30-day deletion.');
  await execFileAsync('oci', ['os', 'object', 'put', '--namespace', namespace, '--bucket-name', bucket, '--name', `${prefix}${filename}`, '--file', path, '--force', ...auth], { timeout: 120000 });
  const { stdout } = await execFileAsync('oci', ['os', 'object', 'list', '--namespace', namespace, '--bucket-name', bucket, '--prefix', prefix, '--all', ...auth], { timeout: 120000, maxBuffer: 4_000_000 });
  const objects = (JSON.parse(stdout).data ?? []).filter(object => object.name.startsWith(`${prefix}${prefixName}-`) && Number.isFinite(timestamp(object.name)));
  const cutoff = Date.now() - 30 * 86400000;
  for (const object of objects) {
    const created = timestamp(object.name);
    if (created < cutoff) await execFileAsync('oci', ['os', 'object', 'delete', '--namespace', namespace, '--bucket-name', bucket, '--name', object.name, '--force', ...auth], { timeout: 120000 });
  }
  console.log(`Local backup verified and uploaded to OCI: ${filename}`);
} else {
  console.log(`Local backup verified: ${filename}. OCI off-site backup is not configured.`);
}
await writeFile(statusPath, new Date().toISOString(), { mode: 0o600 });

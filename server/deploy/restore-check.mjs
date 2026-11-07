import assert from 'node:assert/strict';
import { chmod, copyFile, unlink } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const source = process.argv[2];
if (!source) throw new Error('Pass the backup file to check.');
process.umask(0o077);
const restored = join(tmpdir(), `tracker-restore-${randomUUID()}.sqlite`);
await copyFile(resolve(source), restored);
await chmod(restored, 0o600);
try {
  const check = new DatabaseSync(restored, { readOnly: true });
  try {
    assert.equal(check.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.equal(check.prepare('PRAGMA foreign_key_check').all().length, 0);
    const tables = new Set(check.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name));
    for (const table of process.argv.includes('--waitlist') ? ['signups'] : ['accounts', 'account_data', 'sessions', 'communities', 'memberships', 'events', 'commands', 'ranked_profiles', 'ranked_queue', 'ranked_matches', 'ranked_members', 'ranked_evidence', 'ranked_votes']) assert.ok(tables.has(table), `Missing table: ${table}`);
    if (process.argv.includes('--waitlist')) {
      const columns = check.prepare('PRAGMA table_info(signups)').all().map(column => column.name);
      for (const name of ['email', 'code', 'referred_by', 'source', 'joined_at', 'consent']) assert.ok(columns.includes(name), `Missing column: ${name}`);
    }
  }
  finally { check.close(); }
  const localModule = resolve('.server-build/server/service.js');
  const deployedModule = new URL('../app/server/service.js', import.meta.url);
  const servicePath = existsSync(localModule) ? localModule : fileURLToPath(deployedModule);
  const require = createRequire(import.meta.url);
  if (!process.argv.includes('--waitlist')) {
  const { CompetitiveService } = require(servicePath);
  const service = new CompetitiveService(restored);
  try {
    const tables = new Set(service.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name));
    for (const table of ['accounts', 'account_data', 'sessions', 'communities', 'memberships', 'events', 'commands', 'ranked_profiles', 'ranked_queue', 'ranked_matches', 'ranked_members', 'ranked_evidence', 'ranked_votes']) assert.ok(tables.has(table), `Missing table: ${table}`);
  } finally { service.db.close(); }
  }
} finally {
  for (const suffix of ['', '-wal', '-shm']) await unlink(`${restored}${suffix}`).catch(error => { if (error.code !== 'ENOENT') throw error; });
}
console.log('Backup restore check passed.');

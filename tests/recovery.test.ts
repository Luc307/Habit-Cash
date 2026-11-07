import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

test('waitlist snapshot restores in isolation; old local copies expire; failed OCI settings never mark success', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tracker-recovery-test-'));
  try {
    const source = join(dir, 'signups.sqlite'), backups = join(dir, 'backups'); mkdirSync(backups);
    const db = new DatabaseSync(source);
    db.exec("CREATE TABLE signups(email TEXT PRIMARY KEY,code TEXT,referred_by TEXT,source TEXT,joined_at TEXT,consent TEXT); INSERT INTO signups VALUES('test@example.invalid','test',NULL,NULL,CURRENT_TIMESTAMP,'2026-11-06')");
    db.close();
    writeFileSync(join(backups, 'waitlist-2020-01-01T00-00-00-000Z.sqlite'), 'old');
    const status = join(dir, 'last-success');
    const env = { ...process.env, COMPETITIVE_DB: source, COMPETITIVE_BACKUP_DIR: backups, COMPETITIVE_BACKUP_STATUS: status, BACKUP_PREFIX: 'waitlist', OCI_BACKUP_NAMESPACE: '', OCI_BACKUP_BUCKET: '', OCI_BACKUP_REGION: '' };
    const run = spawnSync(process.execPath, [resolve('server/deploy/backup.mjs')], { env, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const files = readdirSync(backups); assert.equal(files.length, 1); assert.match(files[0], /^waitlist-/);
    const restore = spawnSync(process.execPath, [resolve('server/deploy/restore-check.mjs'), join(backups, files[0]), '--waitlist'], { encoding: 'utf8' });
    assert.equal(restore.status, 0, restore.stderr);
    const previous = readFileSync(status, 'utf8');
    const failure = spawnSync(process.execPath, [resolve('server/deploy/backup.mjs')], { env: { ...env, OCI_BACKUP_BUCKET: 'partial-settings' }, encoding: 'utf8' });
    assert.notEqual(failure.status, 0); assert.equal(readFileSync(status, 'utf8'), previous);
    const unchanged = new DatabaseSync(source, { readOnly: true });
    assert.equal((unchanged.prepare('SELECT count(*) AS n FROM signups').get() as { n: number }).n, 1); unchanged.close();
  } finally {
    // mkdtemp creates a dedicated child of the system temp directory.
    assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + require('node:path').sep));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('restore rejects an unrelated database before application migrations can create missing tables', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tracker-empty-restore-test-'));
  try {
    const path = join(dir, 'empty.sqlite'); const db = new DatabaseSync(path); db.close();
    const result = spawnSync(process.execPath, [resolve('server/deploy/restore-check.mjs'), path], { encoding: 'utf8' });
    assert.notEqual(result.status, 0, 'An empty SQLite file is not an application backup.');
    assert.match(result.stderr, /Missing table/);
  } finally { assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + require('node:path').sep)); rmSync(dir, { recursive: true, force: true }); }
});

test('monitor still prepares an outage alert when its database cannot be opened', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tracker-monitor-test-'));
  try {
    const result = spawnSync(process.execPath, [resolve('server/deploy/check-operations.mjs')], { env: { ...process.env, OCI_ALERT_TOPIC: 'test-topic', TRACKER_ALERT_DRY_RUN: '1', COMPETITIVE_DB: join(dir, 'missing.sqlite'), TRACKER_ALERT_STATE: join(dir, 'state.json') }, encoding: 'utf8', timeout: 15000 });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /moderation database unavailable/);
  } finally { assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + require('node:path').sep)); rmSync(dir, { recursive: true, force: true }); }
});

test('installer failure restores the previous release and proxy config', { skip: process.platform === 'win32' ? 'Linux symlink semantics; also verified on the Oracle host in a temporary directory.' : false }, () => {
  const installer = readFileSync('server/deploy/install-ubuntu.sh','utf8');
  const start = installer.indexOf('rollback_on_failure() {'), end = installer.indexOf('trap rollback_on_failure EXIT',start);
  assert.ok(start>0 && end>start);
  const rollback = installer.slice(start,end).replaceAll('/opt/tracker','${fixture}/opt/tracker').replaceAll('/etc/caddy','${fixture}/etc/caddy');
  const script = `set -eu
fixture=$(mktemp -d /tmp/tracker-rollback.XXXXXX)
case "$(readlink -f "$fixture")" in /tmp/tracker-rollback.*) ;; *) exit 1;; esac
trap 'rm -rf -- "$fixture"' EXIT
export fixture
mkdir -p "$fixture/opt/tracker/old" "$fixture/opt/tracker/new" "$fixture/etc/caddy"
ln -s "$fixture/opt/tracker/new" "$fixture/opt/tracker/current"
printf previous > "$fixture/config-backup"
printf candidate > "$fixture/etc/caddy/Caddyfile"
set +e
bash <<'CHILD'
systemctl() { return 0; }
previous_release="$fixture/opt/tracker/old"
config_backup="$fixture/config-backup"
had_config=true
${rollback}
trap rollback_on_failure EXIT
exit 7
CHILD
status=$?
set -e
test "$status" = 7
test "$(readlink "$fixture/opt/tracker/current")" = "$fixture/opt/tracker/old"
test "$(cat "$fixture/etc/caddy/Caddyfile")" = previous
printf 'Rollback isolation check passed.\\n'
`;
  const result = spawnSync('bash',['-s'],{input:script,encoding:'utf8',timeout:15000});
  assert.equal(result.status,0,result.error?.message ?? result.stderr);
});

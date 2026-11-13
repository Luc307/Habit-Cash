import { DatabaseSync } from 'node:sqlite';
import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

process.umask(0o077);
const topic = process.env.OCI_ALERT_TOPIC;
if (!topic) throw Error('Set OCI_ALERT_TOPIC after confirming the operator email subscription.');
const statePath = process.env.TRACKER_ALERT_STATE ?? '/var/lib/tracker/alert-state.json';
const publish = async (title, body) => {
  if (process.env.TRACKER_ALERT_DRY_RUN === '1') { console.log(JSON.stringify({ title, body })); return; }
  await promisify(execFile)('oci', ['ons', 'message', 'publish', '--topic-id', topic, '--title', title, '--body', body, '--auth', 'instance_principal', '--region', process.env.OCI_BACKUP_REGION || 'eu-frankfurt-1'], { timeout: 45000 });
};
if (process.argv.includes('--test')) {
  await publish('Habit Cash alert delivery test', 'Luc: confirm receipt in the security privacy chat. This verifies notification delivery, not application health.');
  console.log('Operator delivery test published.');
} else {
  const failures = [];
  for (const [name, url] of [['app backup/disk/API', 'http://127.0.0.1:3001/healthz'], ['waitlist backup/disk/API', 'http://127.0.0.1:3002/launch/healthz']]) {
    try { if (!(await fetch(url, { signal: AbortSignal.timeout(5000) })).ok) failures.push(name); }
    catch { failures.push(name); }
  }
  try {
    const db = new DatabaseSync(process.env.COMPETITIVE_DB ?? '/var/lib/tracker/competitive.sqlite', { readOnly: true });
    try {
    if (db.prepare("SELECT 1 FROM safety_reports WHERE resolved IS NULL AND reason='child-safety' LIMIT 1").get()) failures.push('urgent child-safety report');
    else if (db.prepare('SELECT 1 FROM safety_reports WHERE resolved IS NULL LIMIT 1').get()) failures.push('moderation queue requires review');
    } finally { db.close(); }
  } catch { failures.push('moderation database unavailable'); }
  const status = failures.join('; ');
  let prior = {};
  try { prior = JSON.parse(await readFile(statePath, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if ((status && (prior.status !== status || Date.now() - (prior.sentAt ?? 0) > 6 * 3600_000)) || (!status && prior.status)) {
    await publish(status ? 'Habit Cash needs attention' : 'Habit Cash recovered', status ? `${status}. Connect through SSH and follow docs/SECURITY-PRIVACY.md. Do not forward private photos or account data.` : 'Local health checks recovered and no open safety reports remain. External availability monitoring remains separate.');
    if (process.env.TRACKER_ALERT_DRY_RUN !== '1') {
      await writeFile(statePath, JSON.stringify({ status, sentAt: Date.now() }), { mode: 0o600 });
      console.log('Operator status alert published.');
    }
  }
}

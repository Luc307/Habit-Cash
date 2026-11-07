// Run only through trusted SSH with the service stopped, or with a short busy timeout.
// No public moderation endpoint or shared administrator password exists.
import { CompetitiveService } from './service';
import { writeFileSync } from 'node:fs';

if (require.main === module) {
  const [command, report, action] = process.argv.slice(2);
  const path = process.env.COMPETITIVE_DB;
  if (!path) throw new Error('Set COMPETITIVE_DB to the production database path.');
  process.umask(0o077);
  const service = new CompetitiveService(path);
  try {
    if (command === 'queue') {
      // Intentionally no photo bytes, synced habits, passwords or session tokens.
      console.log(JSON.stringify(service.db.prepare('SELECT id,target,evidence,reason,at FROM safety_reports WHERE resolved IS NULL ORDER BY CASE reason WHEN \'child-safety\' THEN 0 ELSE 1 END,at LIMIT 100').all(), null, 2));
    } else if (command === 'export-photo' && report && action) {
      const row = service.db.prepare('SELECT r.reason,e.photo FROM safety_reports r JOIN ranked_evidence e ON e.id=r.evidence WHERE r.id=? AND r.resolved IS NULL').get(report) as { reason: string; photo: string | null } | undefined;
      if (!row?.photo) throw new Error('No active photo for this report.');
      if (row.reason === 'child-safety') throw new Error('Do not export suspected child-abuse material. Follow the specialist escalation procedure.');
      writeFileSync(action, Buffer.from(row.photo.split(',')[1], 'base64'), { mode: 0o600, flag: 'wx' });
      console.log('Private review copy written. Delete it immediately after review.');
    } else if (command === 'resolve' && report && action) {
      service.transaction(() => service.safety.moderate(report, action));
      console.log('Report resolved.');
    } else throw new Error('Usage: moderate.js queue | resolve REPORT_ID dismiss|remove|suspend | export-photo REPORT_ID PRIVATE_FILE');
  } finally { service.db.close(); }
}

import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { ApiError } from './service';

export const CONTENT_POLICY = '2026-11-05';
export const REPORT_REASONS = ['sexual-content', 'child-safety', 'violence', 'harassment', 'privacy', 'spam', 'other'] as const;
export function blocked(db: DatabaseSync, a: string, b: string) {
  return !!db.prepare('SELECT 1 FROM safety_blocks WHERE (user=? AND target=?) OR (user=? AND target=?)').get(a, b, b, a);
}
export class SafetyService {
  constructor(readonly db: DatabaseSync, readonly clock: () => number) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS safety_acceptance(user TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, policy TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS safety_blocks(user TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, target TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, PRIMARY KEY(user,target));
      CREATE TABLE IF NOT EXISTS safety_reports(id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, target TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, evidence TEXT REFERENCES ranked_evidence(id) ON DELETE CASCADE, reason TEXT NOT NULL, at INTEGER NOT NULL, resolved INTEGER, action TEXT);
      CREATE TABLE IF NOT EXISTS safety_removed(evidence TEXT PRIMARY KEY REFERENCES ranked_evidence(id) ON DELETE CASCADE, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS safety_suspended(user TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS safety_reports_open ON safety_reports(resolved,at);
    `);
  }
  accepted(user: string) { return !!this.db.prepare('SELECT 1 FROM safety_acceptance WHERE user=? AND policy=?').get(user, CONTENT_POLICY); }
  requireAcceptance(user: string) { if (!this.accepted(user)) throw new ApiError('Open Account, then Safety and privacy, and accept the content rules before sharing or finding opponents.', 403); }
  snapshot(user: string, search = '') {
    search = search.trim().toLowerCase();
    if (!/^[a-z0-9_]{0,24}$/.test(search)) throw new ApiError('Search using letters, numbers or underscores.');
    const encountered = this.db.prepare('SELECT a.id,a.name FROM accounts a WHERE a.id<>? AND instr(lower(a.name),?)>0 AND (EXISTS(SELECT 1 FROM ranked_members x JOIN ranked_members y ON y.match=x.match WHERE x.user=? AND y.user=a.id) OR EXISTS(SELECT 1 FROM memberships x JOIN memberships y ON y.community=x.community WHERE x.user=? AND y.user=a.id)) ORDER BY a.name LIMIT 101').all(user,search,user,user) as { id: string; name: string }[];
    const players = encountered.slice(0,100).map(player => ({ ...player, name: blocked(this.db,user,player.id) || this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(player.id) ? 'Blocked player' : player.name }));
    const photos = this.db.prepare('SELECT e.id,e.user,e.caption,e.at FROM ranked_evidence e JOIN ranked_members m ON m.match=e.match WHERE m.user=? AND e.user<>? AND e.photo IS NOT NULL AND NOT EXISTS(SELECT 1 FROM safety_removed r WHERE r.evidence=e.id) ORDER BY e.at DESC LIMIT 100').all(user,user) as { id: string; user: string; caption: string; at: number }[];
    return { policy: CONTENT_POLICY, accepted: this.accepted(user), players, playersLimited: encountered.length > 100, photos: photos.filter(photo => !blocked(this.db,user,photo.user) && !this.db.prepare('SELECT 1 FROM safety_suspended WHERE user=?').get(photo.user)), blocks: this.db.prepare('SELECT b.target AS id,a.name FROM safety_blocks b JOIN accounts a ON a.id=b.target WHERE b.user=?').all(user) };
  }
  peer(user: string, target: unknown): string {
    if (typeof target !== 'string' || target === user || !this.db.prepare('SELECT 1 FROM accounts WHERE id=?').get(target)) throw new ApiError('Choose another player.');
    if (!this.db.prepare('SELECT 1 FROM ranked_members a JOIN ranked_members b ON b.match=a.match WHERE a.user=? AND b.user=? LIMIT 1').get(user, target)
      && !this.db.prepare('SELECT 1 FROM memberships a JOIN memberships b ON b.community=a.community WHERE a.user=? AND b.user=? LIMIT 1').get(user, target)) throw new ApiError('You can report or block players you encountered.', 403);
    return target;
  }
  command(user: string, path: string, body: Record<string, unknown>) {
    if (typeof body.requestId !== 'string' || !body.requestId || body.requestId.length > 100) throw new ApiError('Invalid request.');
    const prior = this.db.prepare('SELECT path FROM commands WHERE user=? AND id=?').get(user, body.requestId) as { path: string } | undefined;
    if (prior) { if (prior.path !== path) throw new ApiError('Request identity was already used.', 409); return this.snapshot(user); }
    if (path === '/safety/accept') {
      if (body.policy !== CONTENT_POLICY) throw new ApiError('Read the current content rules.');
      this.db.prepare('INSERT INTO safety_acceptance VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET policy=excluded.policy,at=excluded.at').run(user, CONTENT_POLICY, this.clock());
    } else if (path === '/safety/block') {
      // Unblock remains possible after a match record is removed.
      const target = body.blocked === false && typeof body.user === 'string' && this.db.prepare('SELECT 1 FROM safety_blocks WHERE user=? AND target=?').get(user, body.user) ? body.user : this.peer(user, body.user);
      if (typeof body.blocked !== 'boolean') throw new ApiError('Choose block or unblock.');
      if (body.blocked) {
        this.db.prepare('INSERT OR IGNORE INTO safety_blocks VALUES(?,?)').run(user, target);
        // Cancel a shared unfinished match without a leaving/rating penalty.
        this.db.prepare("UPDATE ranked_matches SET status='cancelled' WHERE status IN ('active','review') AND id IN (SELECT a.match FROM ranked_members a JOIN ranked_members b ON b.match=a.match WHERE a.user=? AND b.user=?)").run(user, target);
      } else this.db.prepare('DELETE FROM safety_blocks WHERE user=? AND target=?').run(user, target);
    } else if (path === '/safety/report') {
      if (!(REPORT_REASONS as readonly unknown[]).includes(body.reason)) throw new ApiError('Choose a safety reason.');
      const target = this.peer(user, body.user);
      let evidence: string | null = null;
      if (body.evidence !== undefined) {
        if (typeof body.evidence !== 'string' || !this.db.prepare('SELECT 1 FROM ranked_evidence e JOIN ranked_members m ON m.match=e.match WHERE e.id=? AND e.user=? AND m.user=?').get(body.evidence, target, user)) throw new ApiError('This photo is private.', 403);
        evidence = body.evidence;
      }
      const recent = this.db.prepare('SELECT count(*) AS n FROM safety_reports WHERE user=? AND at>?').get(user, this.clock() - 86400000) as { n: number };
      if (recent.n >= 20) throw new ApiError('Report limit reached. Contact support for urgent help.', 429);
      this.db.prepare('INSERT INTO safety_reports(id,user,target,evidence,reason,at) VALUES(?,?,?,?,?,?)').run(randomUUID(), user, target, evidence, body.reason as string, this.clock());
    } else throw new ApiError('Endpoint not found.', 404);
    this.db.prepare('INSERT INTO commands VALUES(?,?,?)').run(user, body.requestId, path);
    return this.snapshot(user);
  }
  moderate(report: string, action: string) {
    if (!['dismiss', 'remove', 'suspend'].includes(action)) throw new ApiError('Choose dismiss, remove or suspend.');
    const row = this.db.prepare('SELECT * FROM safety_reports WHERE id=? AND resolved IS NULL').get(report) as { target: string; evidence: string | null } | undefined;
    if (!row) throw new ApiError('Open report not found.', 404);
    if (action === 'remove' && !row.evidence) throw new ApiError('This report has no photo. Suspend the account if appropriate.');
    if (action !== 'dismiss' && row.evidence) {
      this.db.prepare('INSERT OR IGNORE INTO safety_removed VALUES(?,?)').run(row.evidence, this.clock());
      this.db.prepare("UPDATE ranked_evidence SET photo=NULL,caption='',reason=NULL,reviewer=NULL,claimed_until=NULL WHERE id=?").run(row.evidence);
    }
    if (action === 'suspend') {
      this.db.prepare('INSERT OR IGNORE INTO safety_suspended VALUES(?,?)').run(row.target, this.clock());
      this.db.prepare('DELETE FROM sessions WHERE user=?').run(row.target);
      this.db.prepare('DELETE FROM ranked_queue WHERE user=?').run(row.target);
      this.db.prepare('DELETE FROM ranked_push_tokens WHERE user=?').run(row.target);
      this.db.prepare('INSERT OR IGNORE INTO safety_removed SELECT id,? FROM ranked_evidence WHERE user=?').run(this.clock(), row.target);
      this.db.prepare("UPDATE ranked_evidence SET photo=NULL,caption='',reason=NULL,reviewer=NULL,claimed_until=NULL WHERE user=?").run(row.target);
    }
    if (action !== 'dismiss') this.db.prepare("UPDATE ranked_matches SET status='cancelled' WHERE status IN ('active','review') AND id IN (SELECT match FROM ranked_members WHERE user=?)").run(row.target);
    this.db.prepare('UPDATE safety_reports SET resolved=?,action=? WHERE id=?').run(this.clock(), action, report);
  }
  finalize() { this.db.prepare('DELETE FROM safety_reports WHERE resolved IS NOT NULL AND resolved<?').run(this.clock() - 30 * 86400000); }
}

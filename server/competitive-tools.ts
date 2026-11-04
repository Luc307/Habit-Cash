import { randomUUID } from 'node:crypto';
import { ApiError, CompetitiveService } from './service';
import { activeRun, dateAt, emptyState, startRun, touch } from '../src/domain/model';

function testCourse(at: number) {
  const state = emptyState(); state.zone = 'UTC'; startRun(state, at);
  return state;
}

// Called inside the API transaction. Test scores exist only inside this private round.
export function competitiveTestAction(service: CompetitiveService, user: string, input: Record<string, unknown>) {
  let round = service.current(user);
  const now = service.clock();
  if (input.action === 'create') {
    if (round && !round.testing) throw new ApiError('Leave your current community before creating a test community.', 409);
    if (!round) {
      service.command(user, '/create', { requestId: randomUUID(), name: 'Test community', duration: 7 });
      round = service.current(user)!; round.testing = true;
      const course = testCourse(now);
      round.members[0].course = course; round.members[0].run = activeRun(course)!.id;
      service.saveRound(round);
    }
    return service.snapshot(user);
  }
  if (!round?.testing) throw new ApiError('These controls only work in a test community.', 403);
  if (round.creator !== user) throw new ApiError('Only the test community creator can use these controls.', 403);
  if (input.community !== round.id) throw new ApiError('The test community changed. Refresh before trying again.', 409);
  if (input.action === 'add-player') {
    if (round.status !== 'lobby') throw new ApiError('Add test opponents before starting the round.');
    const bots = round.members.filter(member => member.testName);
    if (bots.length >= 3) throw new ApiError('This test community already has three opponents.');
    const course = testCourse(now);
    round.members.push({ user: `test:${randomUUID()}`, testName: ['Test Alex', 'Test Sam', 'Test Jordan'][bots.length], joined: now, left: null, course, run: activeRun(course)!.id, rank: null });
  } else if (input.action === 'reward') {
    if (round.status !== 'active') throw new ApiError('Start the test round before adding progress.');
    const member = round.members.find(member => member.user === input.target && member.left === null);
    if (!member?.course || !member.run) throw new ApiError('Choose an active player in this test round.');
    const completion = randomUUID();
    member.course.completions.push({ id: completion, item: completion, kind: 'task', reward: 20, rewardUnit: 'percent', run: member.run, at: now, date: dateAt(now, member.course.zone, member.course.dayBoundaryFrom ?? Infinity), undone: null });
    touch(member.course, now, false);
  } else if (input.action === 'finish') {
    if (round.status !== 'active') throw new ApiError('Start the test round before finishing it.');
    round.endsAt = now;
  } else throw new ApiError('Unknown test action.');
  service.saveRound(round);
  if (input.action === 'finish') service.finalize();
  return service.snapshot(user);
}

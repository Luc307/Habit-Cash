import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { accountFingerprint } from '../domain/account';
import { captureCourseEvents } from '../domain/competitive';
import { analyticsEnabled, recordAnalytics } from './analytics';
import type { AnalyticsName } from '../domain/analytics';
import { load, transact } from './storage';
import { initializeTracking, type State } from '../domain/model';
import { earnedGoals, equipStockGoals } from '../domain/goals';
import { claimProgressCelebration, savedCheckInScene, type CheckInScene, type HomeCheckIn, type ProgressCelebration } from '../domain/progress-celebration';

type Change = (state: State, now: number) => void | State;
type Presentation = ProgressCelebration | CheckInScene;
type Store = { celebration: Presentation | null; dismissCelebration: (scene: Presentation) => void; state: State | null; now: number; busy: boolean; error: string; act: (change: Change, onSaved?: () => void, homeCheckIn?: HomeCheckIn) => Promise<boolean>; update: (change: (state: State) => void) => Promise<boolean>; accountUpdate: (change: (state: State) => void | State) => Promise<boolean>; retry: () => void; clearError: () => void };
const Context = createContext<Store>(null!);
export const useStore = () => useContext(Context);
export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null), [now, setNow] = useState(() => Date.now());
  const [celebrations, setCelebrations] = useState<Presentation[]>([]);
  const dismissCelebration = useCallback((scene: Presentation) => setCelebrations(scenes => scenes[0] === scene ? scenes.slice(1) : scenes), []);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pending = useRef<(() => Promise<boolean>) | null>(null), queue = useRef(Promise.resolve());
  const act = useCallback((change: Change, observe = false, capture = true, trackCloud = true, showGoalScene = true, onSaved?: () => void, homeCheckIn?: HomeCheckIn): Promise<boolean> => {
    const operation = async () => {
      if (!observe) setBusy(true);
      const events: AnalyticsName[] = [];
      let actionRejected = false;
      const earned: ProgressCelebration[] = [];
      let checkIn: CheckInScene | null = null;
      try {
        const next = await transact(s => {
          const fingerprint = accountFingerprint(s);
          const cloud = s.cloud;
          const before = {
            ...s,
            completions: s.completions.map(c => ({ ...c })),
            runs: s.runs.map(run => ({ ...run, effects: run.effects?.slice() })),
          };
          if (capture) initializeTracking(s, Date.now());
          const at = Math.max(s.lastSeen, Date.now());
          const trackAction = analyticsEnabled() && trackCloud && (!observe || !capture);
          const itemCount = s.items.length;
          const checkInCount = s.completions.length;
          const tourCompleted = s.tourCompleted === true;
          let next: State;
          try { next = change(s, at) ?? s; }
          catch (error) { actionRejected = true; throw error; }
          if (trackAction && next === s) {
            if (!observe && next.items.length > itemCount) events.push('objective_created');
            if (!tourCompleted && next.tourCompleted === true) events.push('intro_complete');
            if (!observe && next.completions.slice(checkInCount).some(completion => !completion.undone && completion.kind !== 'quit')) events.push('check_in_saved');
          }
          if (capture) {
            if (next === s) captureCourseEvents(before, next, at);
            else next.competitive = before.competitive;
          }
          if (!next.runs.length) initializeTracking(next, at);
          const effectsAdded = next === s && next.runs.some(run => {
            const prior = before.runs.find(previous => previous.id === run.id);
            return (run.effects?.length ?? 0) > (prior?.effects?.length ?? 0);
          });
          if (trackCloud && (capture || effectsAdded)) {
            const goal = equipStockGoals(next, next.lastSeen);
            if (goal && showGoalScene && next === s && before.tourCompleted && !earnedGoals(before, before.lastSeen).includes(goal)) {
              earned.push({ kind: 'goal', title: goal.title, detail: goal.reward, value: goal.value });
            }
          }
          if (capture && trackCloud && next === s) {
            const progress = claimProgressCelebration(before, next, at);
            if (progress) earned.push(progress);
          }
          if (trackCloud && cloud) next.cloud = { ...cloud, dirty: cloud.dirty || fingerprint !== accountFingerprint(next) };
          checkIn = savedCheckInScene(before, next, at, homeCheckIn, earned);
          return next;
        });
        for (const event of events) recordAnalytics(event);
        if (checkIn || earned.length) setCelebrations(scenes => [
          ...scenes, ...(checkIn ? [checkIn, ...earned.filter(scene => scene.kind === 'quit')] : earned),
        ]);
        setState(next); setNow(Math.max(next.lastSeen, Date.now()));
        if (!observe) { setError(''); pending.current = null; }
      } catch (e) { if (!observe) recordAnalytics(actionRejected ? 'action_rejected' : 'local_save_failed'); if (!observe || !pending.current) { setError(e instanceof Error ? e.message : 'Save failed. Retry to save your action.'); pending.current = operation; } return false; }
      finally { if (!observe) setBusy(false); }
      onSaved?.();
      return true;
    };
    const result = queue.current.then(operation); queue.current = result.then(() => {}, () => {}); return result;
  }, []);
  const save = useCallback((change: Change, onSaved?: () => void, homeCheckIn?: HomeCheckIn) => act(change, false, true, true, true, onSaved, homeCheckIn), [act]);
  const accountUpdate = useCallback((change: (state: State) => void | State) => act(change, true, false, false), [act]);
  const update = useCallback((change: (state: State) => void) => act(change, true, false), [act]);
  useEffect(() => {
    const boot = async () => { try { const previous = await load(); await act(s => { if (s.tourCompleted && previous.lastSeen > 0) s.introClosedAt ??= previous.lastSeen; s.preferences.habits = true; s.preferences.tasks = true; }, false, true, true, false); } catch (e) { recordAnalytics('local_load_failed'); setError(String(e)); pending.current = async () => { await boot(); return true; }; } };
    void boot();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void act(() => {}, true); }, 15000);
    const subscription = AppState.addEventListener('change', value => { if (value === 'active') void act(() => {}, true); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [act]);
  return <Context.Provider value={{ celebration: celebrations[0] ?? null, dismissCelebration, state, now: Math.max(now, state?.lastSeen ?? 0), busy, error, act: save, update, accountUpdate, retry: () => { void pending.current?.(); }, clearError: () => setError('') }}>{children}</Context.Provider>;
}

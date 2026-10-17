import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { load, transact } from './storage';
import { touch, type State } from '../domain/model';

type Store = { state: State | null; now: number; busy: boolean; error: string; act: (change: (state: State, now: number) => void | State) => Promise<boolean>; retry: () => void; clearError: () => void };
const Context = createContext<Store>(null!);
export const useStore = () => useContext(Context);
export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null), [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pending = useRef<(() => Promise<boolean>) | null>(null), queue = useRef(Promise.resolve());
  const act = useCallback((change: (state: State, now: number) => void | State, observe = false): Promise<boolean> => {
    const operation = async () => {
      if (!observe) setBusy(true);
      try {
        const next = await transact(s => { const at = touch(s, Date.now()); return change(s, at) ?? s; });
        setState(next); setNow(Math.max(next.lastSeen, Date.now()));
        if (!observe) { setError(''); pending.current = null; } return true;
      } catch (e) { if (!observe || !pending.current) { setError(e instanceof Error ? e.message : 'Save failed. Retry to save your action.'); pending.current = operation; } return false; }
      finally { if (!observe) setBusy(false); }
    };
    const result = queue.current.then(operation); queue.current = result.then(() => {}); return result;
  }, []);
  useEffect(() => {
    const boot = async () => { try { await load(); await act(() => {}); } catch (e) { setError(String(e)); pending.current = async () => { await boot(); return true; }; } };
    void boot();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void act(() => {}, true); }, 30000);
    const subscription = AppState.addEventListener('change', value => { if (value === 'active') void act(() => {}, true); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [act]);
  return <Context.Provider value={{ state, now: Math.max(now, state?.lastSeen ?? 0), busy, error, act, retry: () => { void pending.current?.(); }, clearError: () => setError('') }}>{children}</Context.Provider>;
}

import { emptyState, type State } from '../domain/model';

// One-time MVP reset requested on 2026-10-17. Keep this generation stable:
// future launches and backup imports must preserve newly saved user data.
const GENERATION = 1;
export function storedState(state: State) {
  return { generation: GENERATION, state };
}
export function restoreState(stored: unknown): State {
  if (stored == null) return emptyState();
  if (typeof stored === 'object') {
    if ('generation' in stored) {
      if (stored.generation === GENERATION && 'state' in stored) return stored.state as State;
      throw Error('Unsupported local data version. Existing data has not changed.');
    }
    // Previous builds stored the raw schema-1 state. Discard it once.
    if ('schema' in stored && stored.schema === 1) return emptyState();
  }
  throw Error('Local data could not be read. Existing data has not changed.');
}

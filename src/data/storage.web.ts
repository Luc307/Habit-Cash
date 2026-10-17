import { emptyState, type State } from '../domain/model';

let database: Promise<IDBDatabase> | null = null;
function db() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('2027-tracker', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('state');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { database = null; reject(Error('Device storage is unavailable. Allow storage, then retry.')); };
    request.onblocked = () => reject(Error('Close other tracker tabs, then retry.'));
  });
  return database;
}
export async function load(): Promise<State> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const request = database.transaction('state').objectStore('state').get('app');
    request.onsuccess = () => resolve(request.result ?? emptyState());
    request.onerror = () => reject(request.error);
  });
}
export async function transact(change: (state: State) => State): Promise<State> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('state', 'readwrite');
    const store = transaction.objectStore('state');
    let next: State, failure: unknown;
    const request = store.get('app');
    request.onsuccess = () => {
      try { next = change(request.result ?? emptyState()); store.put(next, 'app'); }
      catch (error) { failure = error; transaction.abort(); }
    };
    transaction.oncomplete = () => resolve(next);
    transaction.onabort = () => reject(failure ?? transaction.error ?? Error('Save failed. Your previous data is safe.'));
    transaction.onerror = () => { failure ??= transaction.error; };
  });
}

import * as SQLite from 'expo-sqlite';
import { emptyState, type State } from '../domain/model';

let database: ReturnType<typeof SQLite.openDatabaseAsync> | null = null;
async function db() {
  if (!database) database = SQLite.openDatabaseAsync('tracker.db').then(async db => {
    await db.execAsync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)');
    return db;
  });
  return database;
}
export async function load(): Promise<State> {
  const row = await (await db()).getFirstAsync<{ json: string }>('SELECT json FROM app_state WHERE id = 1');
  return row ? JSON.parse(row.json) : emptyState();
}
export async function transact(change: (state: State) => State): Promise<State> {
  let next!: State;
  await (await db()).withExclusiveTransactionAsync(async transaction => {
    const row = await transaction.getFirstAsync<{ json: string }>('SELECT json FROM app_state WHERE id = 1');
    next = change(row ? JSON.parse(row.json) : emptyState());
    await transaction.runAsync('INSERT INTO app_state (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json', JSON.stringify(next));
  });
  return next;
}

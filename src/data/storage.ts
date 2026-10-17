import * as SQLite from 'expo-sqlite';
import type { State } from '../domain/model';
import { restoreState, storedState } from './persistence';

let database: ReturnType<typeof SQLite.openDatabaseAsync> | null = null;
async function db() {
  if (!database) database = SQLite.openDatabaseAsync('tracker.db').then(async db => {
    await db.execAsync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)');
    return db;
  }).catch(error => { database = null; throw error; });
  return database;
}
export async function load(): Promise<State> {
  return transact(state => state);
}
export async function transact(change: (state: State) => State): Promise<State> {
  let next!: State;
  await (await db()).withExclusiveTransactionAsync(async transaction => {
    const row = await transaction.getFirstAsync<{ json: string }>('SELECT json FROM app_state WHERE id = 1');
    next = change(restoreState(row ? JSON.parse(row.json) : null));
    await transaction.runAsync('INSERT INTO app_state (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json', JSON.stringify(storedState(next)));
  });
  return next;
}

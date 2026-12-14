// Хранение: одна запись в IndexedDB этого браузера. На сервер ничего не уходит.
import type { Data } from './core/model';
import { today } from './core/dates';

const DB = 'raspisanie';
const STORE = 'kv';
const KEY = 'data';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export function emptyData(): Data {
  return {
    version: 1, categories: [], items: [], rules: [], days: {}, friends: [],
    settings: {
      friendId: crypto.randomUUID(), friendName: '', shareNeeds: true, sharePlan: false,
      petChoice: {}, petsSeenDays: 0, graceFrom: today(),
    },
  };
}

export async function load(): Promise<Data> {
  const db = await open();
  const v = await new Promise<Data | undefined>((res, rej) => {
    const r = db.transaction(STORE).objectStore(STORE).get(KEY);
    r.onsuccess = () => res(r.result as Data | undefined);
    r.onerror = () => rej(r.error);
  });
  if (!v) return emptyData();
  const base = emptyData();
  return { ...base, ...v, settings: { ...base.settings, ...v.settings } };
}

export async function save(d: Data): Promise<void> {
  const db = await open();
  await new Promise<void>((res, rej) => {
    const t = db.transaction(STORE, 'readwrite');
    t.objectStore(STORE).put(d, KEY);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}

/** Просим браузер не удалять данные при нехватке места (Safari иначе может очистить через 7 дней без посещений). */
export async function askPersist(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}

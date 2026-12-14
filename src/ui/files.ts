import type { Update } from './App';
import { applyImport, exportJson, parseImport } from '../core/importer';
import { decodeFriend, isFriendFile } from '../core/friends';
import type { Data } from '../core/model';

export const MAX_BYTES = 5 * 1024 * 1024;

/** Открыть файл: расписание (импорт) или файл друга (в «Друзья»). */
export async function openIncoming(file: File, update: Update): Promise<{ kind: 'schedule' | 'friend' | 'error'; message: string; date?: string }> {
  if (file.size > MAX_BYTES) return { kind: 'error', message: 'Файл больше 5 МБ' };
  const text = await file.text();
  if (isFriendFile(text)) {
    try {
      const f = decodeFriend(text);
      let own = false;
      update((d) => {
        if (f.id === d.settings.friendId) { own = true; return d; }
        return { ...d, friends: d.friends.filter((x) => x.id !== f.id).concat({ id: f.id, name: f.name, file: f, receivedAt: Date.now() }) };
      });
      return own ? { kind: 'error', message: 'Это ваш собственный файл' } : { kind: 'friend', message: `${f.name} добавлен(а) в «Друзья»` };
    } catch (e) {
      return { kind: 'error', message: `Файл друга повреждён: ${(e as Error).message}` };
    }
  }
  const r = parseImport(text);
  if (r.errors.length) return { kind: 'error', message: `Ошибки в файле: ${r.errors.slice(0, 3).join('; ')}` };
  const items = r.days.reduce((a, d) => a + d.items.length, 0);
  if (!confirm(`Импортировать ${r.title ?? 'расписание'}: дней ${r.days.length}, пунктов ${items}, повторов ${r.rules.length}?\nДни из файла заменят те же дни здесь, отметки по тем же uid сохранятся.`)) {
    return { kind: 'error', message: 'Импорт отменён' };
  }
  update((d) => applyImport(d, r, 'merge'));
  const first = r.days.map((d) => d.date).sort()[0];
  return { kind: 'schedule', message: `Импортировано: дней ${r.days.length}, пунктов ${items}` + (r.warnings.length ? ` (предупреждений: ${r.warnings.length})` : ''), date: first };
}

/** Отдать файл: через «Поделиться» (iPhone: Telegram, почта…) или скачиванием. */
export async function shareFile(name: string, text: string, type: string, title: string): Promise<string> {
  const file = new File([text], name, { type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return 'Готово';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'Отменено';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return `Файл ${name} сохранён в «Загрузки»`;
}

export const backup = (d: Data) => shareFile(`raspisanie-${new Date().toISOString().slice(0, 10)}.json`, exportJson(d), 'application/json', 'Расписание');

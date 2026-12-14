import type { Data } from './model';
import { addDays, isValidDate, today } from './dates';
import { dayStats, isSuccessful, streaks, wellbeing, type DayStat } from './progress';
import { chosen, ROLES } from './pets';

// Формат schedule-friend v1 — тот же, что в приложении Android.
export interface FriendFile {
  format: 'schedule-friend';
  version: 1;
  id: string;
  name: string;
  created: string;
  from: string;
  to: string;
  streak: number;
  best: number;
  days: { date: string; total: number; done: number; partial: number }[];
  needs?: Record<string, number>;
  satisfaction?: number;
  pets?: string[];
  plan?: { date: string; start: string; end?: string; title: string; category?: string }[];
}

export const MAX_DAYS = 90;

export const successfulDays = (stats: DayStat[]) => stats.filter(isSuccessful).length;

export function buildFriendFile(data: Data, now = today()): FriendFile {
  const s = data.settings;
  const from = addDays(now, -(MAX_DAYS - 1));
  const stats = dayStats(data.items);
  const st = streaks(stats, now, s.graceFrom);
  const ok = successfulDays(stats);
  const w = s.shareNeeds ? wellbeing(data, now) : null;
  const hidden = new Set(data.categories.filter((c) => c.share === false).map((c) => c.id));
  const names = new Map(data.categories.map((c) => [c.id, c.name]));
  const plan = s.sharePlan
    ? data.items
        .filter((i) => i.date >= now && i.date <= addDays(now, 6) && !(i.category && hidden.has(i.category)))
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
        .slice(0, 300)
        .map((i) => ({ date: i.date, start: i.start, end: i.end, title: i.title, category: i.category ? names.get(i.category) : undefined }))
    : undefined;
  return {
    format: 'schedule-friend', version: 1, id: s.friendId, name: s.friendName.trim() || 'Друг',
    created: new Date().toISOString().slice(0, 19), from, to: now, streak: st.current, best: st.best,
    days: stats.filter((d) => d.date >= from && d.date <= now && d.total > 0),
    needs: w?.needs, satisfaction: w?.satisfaction,
    pets: ROLES.map((r) => chosen(r.key, s.petChoice, ok).key),
    plan,
  };
}

export function isFriendFile(text: string): boolean {
  try { return JSON.parse(text.replace(/^﻿/, ''))?.format === 'schedule-friend'; } catch { return false; }
}

export function decodeFriend(text: string): FriendFile {
  const f = JSON.parse(text.replace(/^﻿/, ''));
  if (f?.format !== 'schedule-friend') throw new Error('это не файл друга');
  if (f.version !== 1) throw new Error(`версия ${f.version} не поддерживается`);
  if (typeof f.id !== 'string' || !f.id || f.id.length > 64) throw new Error('нет id отправителя');
  if (!Array.isArray(f.days) || f.days.length > 400) throw new Error('неверные дни');
  if (!isValidDate(f.to)) throw new Error('неверная дата');
  for (const d of f.days) if (!isValidDate(d.date) || typeof d.total !== 'number') throw new Error('неверные дни');
  f.name = String(f.name ?? '').trim().slice(0, 40) || 'Друг';
  f.days = f.days.map((d: any) => ({ date: d.date, total: d.total, done: d.done ?? 0, partial: d.partial ?? 0 }));
  return f as FriendFile;
}

export function summary(stats: DayStat[], to: string, n: number) {
  const from = addDays(to, -(n - 1));
  const w = stats.filter((s) => s.date >= from && s.date <= to && s.total > 0);
  const total = w.reduce((a, s) => a + s.total, 0);
  const sc = w.reduce((a, s) => a + s.done - s.partial * 0.5, 0);
  return { percent: total ? Math.floor((sc * 100) / total) : null, successfulDays: w.filter(isSuccessful).length, daysWithItems: w.length };
}

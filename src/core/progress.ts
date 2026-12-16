import type { Category, Data, Effects, Item, Need } from './model';
import { NEEDS } from './model';
import { addDays, minutes } from './dates';

export const SUCCESS_SHARE = 0.7;
export interface DayStat { date: string; total: number; done: number; partial: number }
export const score = (s: DayStat) => s.done - s.partial * 0.5;
export const isSuccessful = (s: DayStat) => s.total > 0 && score(s) >= s.total * SUCCESS_SHARE - 1e-9;

export function dayStats(items: Item[]): DayStat[] {
  const m = new Map<string, DayStat>();
  for (const i of items) {
    const s = m.get(i.date) ?? { date: i.date, total: 0, done: 0, partial: 0 };
    s.total++;
    if (i.done) s.done++;
    if (i.done && i.partial) s.partial++;
    m.set(i.date, s);
  }
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export interface Streak { current: number; best: number; successPercent: number | null; recovering: boolean }

/** Серия (перенос из Android): дни без пунктов не прерывают; после graceFrom один неудачный день прощается. */
export function streaks(stats: DayStat[], today: string, graceFrom?: string): Streak {
  const days = stats.filter((s) => s.total > 0 && s.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const last = days[days.length - 1];
  const todayOk = !!last && last.date === today && isSuccessful(last);
  const past = days.filter((d) => d.date < today);
  const graced = (d: DayStat) => !!graceFrom && d.date >= graceFrom;
  let current = todayOk ? 1 : 0;
  let missedInRow = 0;
  for (let k = past.length - 1; k >= 0; k--) {
    const d = past[k];
    if (isSuccessful(d)) { current++; missedInRow = 0; }
    else if (graced(d) && missedInRow === 0) missedInRow = 1;
    else break;
  }
  const lp = past[past.length - 1];
  const prev = past[past.length - 2];
  const recovering = !!lp && !isSuccessful(lp) && graced(lp) && (!prev || isSuccessful(prev) || !graced(prev));
  let best = 0, run = 0, prevMissed = false;
  for (const d of past) {
    if (isSuccessful(d)) { run++; prevMissed = false; }
    else if (graced(d) && !prevMissed) prevMissed = true;
    else { run = 0; prevMissed = false; }
    best = Math.max(best, run);
  }
  if (todayOk) best = Math.max(best, run + 1);
  best = Math.max(best, current);
  const okCount = past.filter(isSuccessful).length;
  return { current, best, successPercent: past.length ? Math.floor((okCount * 100) / past.length) : null, recovering: recovering && current > 0 };
}

export type Mood = 'happy' | 'ok' | 'sad';
export function mood(items: Item[], now: string, yesterdayOk: boolean | null): Mood {
  const due = items.filter((i) => minutes(i.end ?? i.start) <= minutes(now));
  if (!due.length) return yesterdayOk === false ? 'ok' : 'happy';
  const share = due.reduce((a, i) => a + (!i.done ? 0 : i.partial ? 0.5 : 1), 0) / due.length;
  return share >= SUCCESS_SHARE ? 'happy' : share >= 0.4 ? 'ok' : 'sad';
}

// ---------- Шкала довольства ----------
const e = (g: number, i: number, m: number, o: number, s: number, en: number): Effects =>
  ({ growth: g, impressions: i, movement: m, order: o, social: s, energy: en });
export const DEFAULTS = {
  STUDY: e(8, 0, 0, 0, 0, -6), READING: e(5, 2, 0, 0, 0, -2), OUT: e(2, 10, 4, 0, 2, -2), WALK: e(0, 2, 8, 0, 0, 4),
  HOME: e(0, 0, 1, 6, 0, -1), CALLS: e(0, 1, 0, 0, 8, 2), REST: e(0, 0, 0, 0, 0, 10),
};
export function defaultEffects(id: string, name: string): Effects | undefined {
  const s = `${id} ${name}`.toLowerCase();
  const has = (...w: string[]) => w.some((x) => s.includes(x));
  if (has('sleep', 'rest', 'сон', 'отдых')) return DEFAULTS.REST;
  if (has('read', 'чтени', 'книг')) return DEFAULTS.READING;
  if (has('study', 'учёб', 'учеб', 'норм', 'review', 'повтор')) return DEFAULTS.STUDY;
  if (has('walk', 'sport', 'прогул', 'заряд', 'спорт')) return DEFAULTS.WALK;
  if (has('out', 'выход', 'музей', 'ресторан', 'поездк')) return DEFAULTS.OUT;
  if (has('social', 'call', 'созвон', 'общен', 'звон')) return DEFAULTS.CALLS;
  if (has('home', 'быт', 'гигиен', 'дом')) return DEFAULTS.HOME;
  return undefined;
}
export const effectsOf = (c: Category): Effects => c.effects ?? defaultEffects(c.id, c.name) ?? {};

const REST_TITLE = /^(сон|дневной сон|перерыв|купани|душ(?![а-яё])|отдых)/;
/** Сон, дневной сон, перерывы, купание, душ, отдых восстанавливают Силы, в какой бы категории ни стояли. */
export const isRest = (title: string) => REST_TITLE.test(title.trim().toLowerCase());
/** С этого часа подсказка может говорить о Силах. */
export const EVENING = '17:00';

/** now — текущее время для дня `to` (HH:MM): днём подсказка не говорит о Силах. */
export function wellbeing(data: Data, to: string, windowDays = 27, now?: string) {
  const from = addDays(to, -windowDays);
  const needs: Record<Need, number> = { growth: 50, impressions: 50, movement: 50, order: 50, social: 50, energy: 50 };
  const cats = new Map(data.categories.map((c) => [c.id, effectsOf(c)]));
  // Отсчёт с первого дня, где есть дела; ночью потребности −10 %, Силы восстанавливаются сном.
  const dataStart = data.items.filter((i) => i.date >= from && i.date <= to).map((i) => i.date).sort()[0];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d !== from && dataStart && d > dataStart) {
      for (const k of Object.keys(needs) as Need[]) {
        needs[k] = k === 'energy' ? Math.max(needs[k], 80) : needs[k] * 0.9;
      }
    }
    for (const i of data.items) {
      if (i.date !== d || !i.done) continue;
      const ef = isRest(i.title) ? DEFAULTS.REST : i.category ? cats.get(i.category) : undefined;
      if (!ef) continue;
      const dur = i.end ? (minutes(i.end) - minutes(i.start)) / 60 : 0.5;
      const w = Math.max(0.5, dur) * (i.partial ? 0.5 : 1);
      for (const k of Object.keys(needs) as Need[]) needs[k] = Math.min(100, Math.max(0, needs[k] + (ef[k] ?? 0) * w));
    }
  }
  const vals = Object.values(needs).map(Math.round);
  const mean = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  const rounded = Object.fromEntries(Object.entries(needs).map(([k, v]) => [k, Math.round(v)])) as Record<Need, number>;
  const satisfaction = vals.some((v) => v < 30) ? Math.min(mean, 60) : mean;
  const evening = !now || now >= EVENING;
  const low = NEEDS.filter((n) => evening || n.key !== 'energy').map((n) => ({ n, v: rounded[n.key] })).sort((a, b) => a.v - b.v)[0];
  return { needs: rounded, satisfaction, hint: low.v < 40 ? low.n.hint : null };
}

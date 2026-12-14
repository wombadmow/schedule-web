import type { Category, Data, DayMeta, Effects, Item, Need, Rule } from './model';
import { NEEDS } from './model';
import { addDays, isValidDate, isValidTime, minutes, today, weekdayCode } from './dates';

export interface ImportResult {
  title?: string;
  categories: Category[];
  days: { date: string; meta: DayMeta; items: Item[] }[];
  rules: Rule[];
  errors: string[];
  warnings: string[];
}

const DAY_SETS: Record<string, string[]> = {
  daily: ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'],
  weekdays: ['mo', 'tu', 'we', 'th', 'fr'],
  weekends: ['sa', 'su'],
};

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

/** Разбор schedule-import v1. Ошибки — по-русски, с указанием места. */
export function parseImport(text: string): ImportResult {
  const r: ImportResult = { categories: [], days: [], rules: [], errors: [], warnings: [] };
  let root: any;
  try {
    root = JSON.parse(text.replace(/^﻿/, ''));
  } catch (e) {
    r.errors.push(`Это не JSON: ${(e as Error).message}`);
    return r;
  }
  if (!root || typeof root !== 'object') { r.errors.push('Корень должен быть объектом'); return r; }
  if (root.format !== 'schedule-import') r.errors.push('Поле format должно быть "schedule-import"');
  if (root.version !== 1) r.errors.push('Поддерживается только version: 1');
  if (r.errors.length) return r;
  r.title = str(root.title);
  const defRemind: number[] | undefined = Array.isArray(root.defaults?.remind) ? root.defaults.remind : undefined;

  const catIds = new Set<string>();
  for (const [i, c] of (Array.isArray(root.categories) ? root.categories : []).entries()) {
    const id = str(c?.id), name = str(c?.name);
    if (!id || !name) { r.errors.push(`categories[${i}]: нужны id и name`); continue; }
    let effects: Effects | undefined;
    if (c.effects && typeof c.effects === 'object') {
      effects = {};
      for (const [k, v] of Object.entries(c.effects)) {
        if (!NEEDS.some((n) => n.key === k)) { r.warnings.push(`categories[${i}].effects: неизвестный ключ ${k}`); continue; }
        if (typeof v !== 'number' || v < -100 || v > 100) { r.errors.push(`categories[${i}].effects.${k}: целое от −100 до 100`); continue; }
        effects[k as Need] = Math.round(v);
      }
    }
    catIds.add(id);
    r.categories.push({ id, name, color: str(c.color), effects, share: c.share !== false });
  }

  const remindOf = (v: unknown, where: string) => {
    if (v === undefined) return defRemind;
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'number' || x < 0 || x > 2880)) {
      r.errors.push(`${where}.remind: список минут 0–2880`);
      return undefined;
    }
    return v as number[];
  };

  const itemOf = (o: any, where: string, date: string): Item | null => {
    const start = str(o?.start), title = str(o?.title), end = str(o?.end);
    if (!start || !isValidTime(start)) { r.errors.push(`${where}.start: нужно время "HH:MM"`); return null; }
    if (!title) { r.errors.push(`${where}.title: нужно название`); return null; }
    if (end && (!isValidTime(end) || minutes(end) < minutes(start))) { r.errors.push(`${where}.end: "HH:MM" не раньше start`); return null; }
    const category = str(o.category);
    if (category && !catIds.has(category)) r.warnings.push(`${where}.category: нет категории "${category}"`);
    return {
      id: newId(), uid: str(o.uid), date, start, end, title, category: category && catIds.has(category) ? category : undefined,
      note: str(o.note), location: str(o.location), remind: remindOf(o.remind, where),
      done: o.done === true, partial: o.done === true && o.partial === true, missed: o.missed === true,
      reason: str(o.reason), review: str(o.review), after: str(o.after),
    };
  };

  for (const [i, d] of (Array.isArray(root.days) ? root.days : []).entries()) {
    const date = str(d?.date);
    if (!date || !isValidDate(date)) { r.errors.push(`days[${i}].date: нужна дата "YYYY-MM-DD"`); continue; }
    const items = (Array.isArray(d.items) ? d.items : []).map((o: any, j: number) => itemOf(o, `days[${i}].items[${j}]`, date)).filter(Boolean) as Item[];
    for (const it of items) {
      if (it.after && it.after === it.uid) r.errors.push(`days[${i}]: пункт "${it.title}" не может быть после самого себя`);
      else if (it.after && !items.some((x) => x.uid === it.after)) r.warnings.push(`days[${i}]: after "${it.after}" не найден в этом дне`);
    }
    r.days.push({ date, meta: { title: str(d.title), main: str(d.main), notes: str(d.notes) }, items });
  }

  for (const [i, o] of (Array.isArray(root.repeat) ? root.repeat : []).entries()) {
    const where = `repeat[${i}]`;
    const uid = str(o?.uid), from = str(o?.from), to = str(o?.to);
    if (!uid || uid.includes('@')) { r.errors.push(`${where}.uid: нужен, без "@"`); continue; }
    if (!from || !isValidDate(from)) { r.errors.push(`${where}.from: нужна дата`); continue; }
    if (to && (!isValidDate(to) || to < from)) { r.errors.push(`${where}.to: дата не раньше from`); continue; }
    let days: string[];
    if (o.days === undefined) days = DAY_SETS.daily;
    else if (typeof o.days === 'string' && DAY_SETS[o.days]) days = DAY_SETS[o.days];
    else if (Array.isArray(o.days) && o.days.length && o.days.every((x: unknown) => DAY_SETS.daily.includes(x as string))) days = o.days;
    else { r.errors.push(`${where}.days: daily, weekdays, weekends или список mo..su`); continue; }
    const base = itemOf(o, where, from);
    if (!base) continue;
    r.rules.push({
      uid, start: base.start, end: base.end, title: base.title, category: base.category, note: base.note,
      location: base.location, remind: base.remind, days, from, to,
      except: Array.isArray(o.except) ? o.except.filter((x: unknown) => typeof x === 'string' && isValidDate(x)) : undefined,
    });
  }
  if (!r.days.length && !r.rules.length && !r.errors.length) r.errors.push('Нет ни days, ни repeat');
  return r;
}

export const REPEAT_HORIZON = 60;

/** Вхождения правила с max(from, today) по today+60 (как в приложении). */
export function expandRule(rule: Rule, now = today()): Item[] {
  const out: Item[] = [];
  let d = rule.from > now ? rule.from : now;
  const last = addDays(now, REPEAT_HORIZON);
  while (d <= last && (!rule.to || d <= rule.to)) {
    if (rule.days.includes(weekdayCode(d)) && !rule.except?.includes(d)) {
      out.push({
        id: newId(), uid: `${rule.uid}@${d}`, ruleUid: rule.uid, date: d, start: rule.start, end: rule.end, title: rule.title,
        category: rule.category, note: rule.note, location: rule.location, remind: rule.remind,
      });
    }
    d = addDays(d, 1);
  }
  return out;
}

/**
 * Применить импорт. mode "merge": дни из файла заменяются, остальные остаются;
 * "replace": всё расписание заменяется. Отметки по тому же uid сохраняются (решение пользователя).
 */
export function applyImport(data: Data, r: ImportResult, mode: 'merge' | 'replace', now = today()): Data {
  const keep = new Map(data.items.filter((i) => i.uid).map((i) => [i.uid!, i]));
  const carry = (i: Item): Item => {
    const old = keep.get(i.uid ?? '');
    return old ? { ...i, done: old.done, partial: old.partial, missed: old.missed, reason: old.reason ?? i.reason, review: old.review ?? i.review } : i;
  };
  const fileDates = new Set(r.days.map((d) => d.date));
  const ruleUids = new Set(r.rules.map((x) => x.uid));
  let items = mode === 'replace' ? [] : data.items.filter((i) => (i.ruleUid ? !ruleUids.has(i.ruleUid) : !fileDates.has(i.date)));
  items = items.concat(r.days.flatMap((d) => d.items.map(carry)));
  const rules = (mode === 'replace' ? [] : data.rules.filter((x) => !ruleUids.has(x.uid))).concat(r.rules);
  for (const rule of r.rules) items = items.concat(expandRule(rule, now).map(carry));
  const cats = new Map((mode === 'replace' ? [] : data.categories).map((c) => [c.id, c]));
  for (const c of r.categories) cats.set(c.id, { ...c, effects: c.effects ?? cats.get(c.id)?.effects });
  const days = mode === 'replace' ? {} : { ...data.days };
  for (const d of r.days) days[d.date] = { ...d.meta, selfRating: data.days[d.date]?.selfRating };
  return { ...data, categories: [...cats.values()], items, rules, days };
}

/** Продлить повторы до горизонта (вызывается при запуске). */
export function topUpRules(data: Data, now = today()): Data {
  const have = new Set(data.items.map((i) => i.uid));
  const add = data.rules.flatMap((r) => expandRule(r, now)).filter((i) => !have.has(i.uid));
  return add.length ? { ...data, items: data.items.concat(add) } : data;
}

/** Экспорт в schedule-import v1 (резервная копия, совместима с Android). */
export function exportJson(data: Data): string {
  const strip = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== false && !(Array.isArray(v) && v.length === 0 && false)));
  const dates = [...new Set(data.items.filter((i) => !i.ruleUid).map((i) => i.date).concat(Object.keys(data.days)))].sort();
  const uidOf = new Map(data.items.map((i) => [i.id, i.uid ?? `web-${i.id}`]));
  return JSON.stringify({
    format: 'schedule-import', version: 1, title: 'Резервная копия (веб)',
    categories: data.categories.map((c) => strip({ id: c.id, name: c.name, color: c.color, effects: c.effects, share: c.share === false ? false : undefined })),
    repeat: data.rules.map((r) => strip({ uid: r.uid, start: r.start, end: r.end, title: r.title, category: r.category, note: r.note, location: r.location, remind: r.remind, days: r.days, from: r.from, to: r.to, except: r.except })),
    days: dates.map((date) => strip({
      date, ...data.days[date],
      items: data.items.filter((i) => i.date === date && !i.ruleUid).sort((a, b) => a.start.localeCompare(b.start)).map((i) => strip({
        uid: uidOf.get(i.id), start: i.start, end: i.end, title: i.title, category: i.category, note: i.note, location: i.location,
        remind: i.remind, done: i.done, partial: i.partial, missed: i.missed, reason: i.reason, review: i.review, after: i.after,
      })),
    })),
  }, null, 2);
}

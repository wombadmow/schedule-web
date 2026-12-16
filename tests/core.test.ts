import { describe, expect, it } from 'vitest';
import { applyImport, expandRule, exportJson, parseImport } from '../src/core/importer';
import { dayStats, DEFAULTS, streaks, wellbeing } from '../src/core/progress';
import { chosen, roleOf } from '../src/core/pets';
import { buildFriendFile, decodeFriend, summary } from '../src/core/friends';
import { emptyDataForTest } from './helpers';

const file = JSON.stringify({
  format: 'schedule-import', version: 1,
  categories: [{ id: 'study', name: 'Учёба' }, { id: 'walk', name: 'Прогулка', share: false }],
  days: [{ date: '2026-12-14', title: 'Пн', items: [
    { uid: 'a', start: '08:00', end: '09:00', title: 'Учёба', category: 'study' },
    { uid: 'b', start: '10:00', title: 'Прогулка', category: 'walk', after: 'a' },
  ] }],
  repeat: [{ uid: 'gym', start: '07:00', title: 'Зарядка', days: ['mo', 'we'], from: '2026-12-14', to: '2026-12-31' }],
});

describe('import', () => {
  it('parses and expands', () => {
    const r = parseImport(file);
    expect(r.errors).toEqual([]);
    expect(r.days[0].items).toHaveLength(2);
    expect(expandRule(r.rules[0], '2026-12-14').map((i) => i.date)).toEqual(
      ['2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30']);
  });
  it('reports errors', () => {
    const r = parseImport('{"format":"schedule-import","version":1,"days":[{"date":"2026-13-01","items":[]}]}');
    expect(r.errors[0]).toContain('days[0].date');
  });
  it('keeps done on reimport', () => {
    let d = applyImport(emptyDataForTest(), parseImport(file), 'merge', '2026-12-14');
    d = { ...d, items: d.items.map((i) => (i.uid === 'a' ? { ...i, done: true } : i)) };
    d = applyImport(d, parseImport(file), 'merge', '2026-12-14');
    expect(d.items.find((i) => i.uid === 'a')!.done).toBe(true);
    expect(d.items.filter((i) => i.uid === 'gym@2026-12-14')).toHaveLength(1);
    const back = parseImport(exportJson(d));
    expect(back.errors).toEqual([]);
    expect(back.rules[0].uid).toBe('gym');
  });
});

describe('progress', () => {
  it('streak with grace', () => {
    const s = (date: string, done: number) => ({ date, total: 1, done, partial: 0 });
    const st = streaks([s('2026-12-10', 1), s('2026-12-11', 1), s('2026-12-12', 0), s('2026-12-13', 1)], '2026-12-14', '2026-12-01');
    expect(st.current).toBe(3);
    expect(streaks([s('2026-12-11', 1), s('2026-12-12', 0), s('2026-12-13', 0)], '2026-12-14', '2026-12-01').current).toBe(0);
  });
  it('pet roles', () => {
    expect(roleOf(DEFAULTS.STUDY)).toBe('owl');
    expect(roleOf(DEFAULTS.WALK)).toBe('dog');
    expect(roleOf(DEFAULTS.REST)).toBe('cat');
    expect(roleOf({})).toBeNull();
    expect(chosen('dog', { dog: 'fox' }, 4).key).toBe('dog');
    expect(chosen('dog', { dog: 'fox' }, 5).key).toBe('fox');
  });
});

describe('wellbeing', () => {
  it('starts at first data day and sleep restores energy', () => {
    const d = emptyDataForTest();
    d.categories = [{ id: 'study', name: 'Учёба' }];
    d.items = [{ id: '1', date: '2026-12-14', start: '08:00', end: '12:00', title: 'x', category: 'study', done: true }];
    const w = wellbeing(d, '2026-12-15');
    expect(w.needs.energy).toBe(80);
    expect(w.needs.growth).toBe(74);
  });
});

describe('friends', () => {
  it('summary matches Android', () => {
    const st = [{ date: '2026-12-13', total: 4, done: 4, partial: 0 }, { date: '2026-12-14', total: 4, done: 2, partial: 1 }];
    expect(summary(st, '2026-12-14', 7)).toEqual({ percent: 68, successfulDays: 1, daysWithItems: 2 });
  });
  it('round trip and hidden categories', () => {
    let d = applyImport(emptyDataForTest(), parseImport(file), 'merge', '2026-12-14');
    d = { ...d, settings: { ...d.settings, sharePlan: true, friendName: 'Я' } };
    const f = buildFriendFile(d, '2026-12-14');
    expect(f.plan!.some((p) => p.title === 'Прогулка')).toBe(false);
    expect(decodeFriend(JSON.stringify(f)).name).toBe('Я');
    expect(dayStats(d.items).length).toBeGreaterThan(0);
  });
});

describe('wellbeing energy', () => {
  it('rest titles count as rest; no energy hint during the day', async () => {
    const { isRest, wellbeing } = await import('../src/core/progress');
    expect(isRest('Дневной сон')).toBe(true);
    expect(isRest('Душ')).toBe(true);
    expect(isRest('Подъём, вода, душ')).toBe(false);
    const data = {
      categories: [{ id: 'study', name: 'Учёба' }],
      items: [{ uid: 'a', date: '2026-12-15', start: '08:00', end: '14:00', title: 'Нормы', category: 'study', done: true }],
      days: {},
    } as any;
    expect(wellbeing(data, '2026-12-15', 27, '12:00').hint).toBeNull();
    expect(wellbeing(data, '2026-12-15', 27, '18:00').hint).not.toBeNull();
    expect(wellbeing(data, '2026-12-16', 27).needs.energy).toBe(80);
  });
});

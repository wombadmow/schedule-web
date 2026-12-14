import type { Category, Effects, Item, Need } from './model';
import { effectsOf, mood, type Mood } from './progress';

export type Role = 'owl' | 'dog' | 'cat';
export const ROLES: { key: Role; cares: string }[] = [
  { key: 'owl', cares: 'учёба и чтение' },
  { key: 'dog', cares: 'движение, выходы и общение' },
  { key: 'cat', cares: 'дом, отдых и сон' },
];
export const FAMILIES = [
  { key: 'animals', title: 'Звери', unlock: 0 },
  { key: 'spirits', title: 'Духи', unlock: 0 },
  { key: 'forest', title: 'Лесные', unlock: 5 },
  { key: 'robots', title: 'Роботы', unlock: 15 },
] as const;
export interface Creature { key: string; role: Role; family: string; title: string; fem: boolean }
export const CREATURES: Creature[] = [
  { key: 'owl', role: 'owl', family: 'animals', title: 'Сова', fem: true },
  { key: 'dog', role: 'dog', family: 'animals', title: 'Собака', fem: true },
  { key: 'cat', role: 'cat', family: 'animals', title: 'Кошка', fem: true },
  { key: 'spirit_wise', role: 'owl', family: 'spirits', title: 'Дух знаний', fem: false },
  { key: 'spirit_wind', role: 'dog', family: 'spirits', title: 'Дух ветра', fem: false },
  { key: 'spirit_hearth', role: 'cat', family: 'spirits', title: 'Дух очага', fem: false },
  { key: 'squirrel', role: 'owl', family: 'forest', title: 'Белка', fem: true },
  { key: 'fox', role: 'dog', family: 'forest', title: 'Лиса', fem: true },
  { key: 'hedgehog', role: 'cat', family: 'forest', title: 'Ёж', fem: false },
  { key: 'robot_book', role: 'owl', family: 'robots', title: 'Робот-книжник', fem: false },
  { key: 'robot_run', role: 'dog', family: 'robots', title: 'Робот-бегун', fem: false },
  { key: 'robot_home', role: 'cat', family: 'robots', title: 'Робот-домовой', fem: false },
];
const unlockOf = (c: Creature) => FAMILIES.find((f) => f.key === c.family)!.unlock;
export const isUnlocked = (c: Creature, ok: number) => ok >= unlockOf(c);
export const creatureByKey = (k: string) => CREATURES.find((c) => c.key === k);

const ROLE_OF: Record<Need, Role> = { growth: 'owl', impressions: 'dog', movement: 'dog', social: 'dog', order: 'cat', energy: 'cat' };
const ORDER: Need[] = ['growth', 'impressions', 'movement', 'order', 'social', 'energy'];

/** Роль по потребности с наибольшим положительным коэффициентом (при равенстве — по порядку). */
export function roleOf(effects: Effects): Role | null {
  let best: Need | null = null;
  for (const n of ORDER) if ((effects[n] ?? 0) > 0 && (best === null || (effects[n] ?? 0) > (effects[best] ?? 0))) best = n;
  return best ? ROLE_OF[best] : null;
}

export function chosen(role: Role, choice: Record<string, string>, ok: number): Creature {
  const c = creatureByKey(choice[role] ?? '');
  return c && c.role === role && isUnlocked(c, ok) ? c : CREATURES.find((x) => x.role === role && x.family === 'animals')!;
}

export function nextUnlock(ok: number) {
  const f = FAMILIES.filter((x) => x.unlock > ok).sort((a, b) => a.unlock - b.unlock)[0];
  return f ? { title: f.title, left: f.unlock - ok } : null;
}
export const justUnlocked = (before: number, after: number) => FAMILIES.filter((f) => f.unlock > before && f.unlock <= after);

export interface PetState { role: Role; creature: Creature; mood: Mood | null; total: number; done: number }

export function petStates(items: Item[], cats: Category[], now: string, yesterdayOk: boolean | null, choice: Record<string, string>, ok: number): PetState[] {
  const roles = new Map(cats.map((c) => [c.id, roleOf(effectsOf(c))]));
  return ROLES.map(({ key }) => {
    const own = items.filter((i) => i.category && roles.get(i.category) === key);
    return { role: key, creature: chosen(key, choice, ok), mood: own.length ? mood(own, now, yesterdayOk) : null, total: own.length, done: own.filter((i) => i.done).length };
  });
}

export const needsAttention = (s: PetState[]) => s.find((x) => x.mood === 'sad') ?? s.find((x) => x.mood === 'ok') ?? null;

const PHRASES: Record<Role, Record<Mood, string>> = {
  owl: { happy: 'Сколько нового узнали!', ok: 'Книга ждёт — хоть пару страниц?', sad: 'Скучаю по учёбе. Начнём с малого?' },
  dog: { happy: 'Отлично подвигались, ещё бы погулять!', ok: 'Может, выйдем ненадолго?', sad: 'Засиделись… Пойдём пройдёмся?' },
  cat: { happy: 'Уютно и спокойно.', ok: 'Немного прибраться бы — и отдыхать.', sad: 'Сил маловато. Пора отдохнуть и навести уют.' },
};
export const phrase = (s: PetState) => (s.mood ? PHRASES[s.role][s.mood] : 'Сегодня у меня выходной.');
export const petImage = (c: Creature, m: Mood | null) => `${import.meta.env.BASE_URL}pets/${c.key}_${m ?? 'ok'}.svg`;

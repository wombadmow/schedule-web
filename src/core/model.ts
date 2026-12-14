// Модель данных веб-версии. Совместима с форматом schedule-import v1 (см. приложение Android).

export type Need = 'growth' | 'impressions' | 'movement' | 'order' | 'social' | 'energy';
export const NEEDS: { key: Need; title: string; hint: string }[] = [
  { key: 'growth', title: 'Развитие', hint: 'Мало развития — запланируй чтение или учёбу' },
  { key: 'impressions', title: 'Впечатления', hint: 'Мало впечатлений — запланируй выход из дома' },
  { key: 'movement', title: 'Движение', hint: 'Мало движения — добавь прогулку или зарядку' },
  { key: 'order', title: 'Порядок', hint: 'Накопился беспорядок — выдели полчаса на быт' },
  { key: 'social', title: 'Общение', hint: 'Мало общения — созвонись с близкими' },
  { key: 'energy', title: 'Силы', hint: 'Силы на исходе — нужен отдых или сон пораньше' },
];
export type Effects = Partial<Record<Need, number>>;

export interface Category {
  id: string;
  name: string;
  color?: string;
  effects?: Effects;
  share?: boolean;
}

export interface Item {
  id: string; // внутренний id
  uid?: string; // из импорта
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end?: string;
  title: string;
  category?: string;
  note?: string;
  location?: string;
  remind?: number[];
  done?: boolean;
  partial?: boolean;
  missed?: boolean;
  reason?: string;
  review?: string;
  after?: string;
  ruleUid?: string; // создан правилом повторения
}

export interface Rule {
  uid: string;
  start: string;
  end?: string;
  title: string;
  category?: string;
  note?: string;
  location?: string;
  remind?: number[];
  days: string[]; // mo..su
  from: string;
  to?: string;
  except?: string[];
}

export interface DayMeta {
  title?: string;
  main?: string;
  notes?: string;
  selfRating?: number;
}

export interface Settings {
  friendId: string;
  friendName: string;
  shareNeeds: boolean;
  sharePlan: boolean;
  petChoice: Record<string, string>;
  petsSeenDays: number;
  graceFrom: string;
}

export interface Friend {
  id: string;
  name: string;
  file: unknown;
  receivedAt: number;
}

export interface Data {
  version: 1;
  categories: Category[];
  items: Item[];
  rules: Rule[];
  days: Record<string, DayMeta>;
  settings: Settings;
  friends: Friend[];
}

export const STATUS_LABELS = ['нет', '½', 'да'] as const;
export type ItemState = 'none' | 'missed' | 'partial' | 'done';
export const stateOf = (i: Item): ItemState =>
  i.done ? (i.partial ? 'partial' : 'done') : i.missed ? 'missed' : 'none';

export const MISS_REASONS = ['Устал', 'Отвлёкся на телефон', 'Помешали', 'План нереальный', 'Забыл', 'Передумал'];

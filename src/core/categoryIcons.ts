/** Значок категории (как в Android, core/CategoryIcons.kt). */
const RULES: [string[], string][] = [
  [['sleep', 'сон'], '😴'],
  [['review', 'обзор', 'план', 'plan'], '🗂'],
  [['read', 'чтени', 'книг'], '📖'],
  [['study', 'учёб', 'учеб', 'норм', 'курс'], '📚'],
  [['work', 'job', 'работ', 'проект', 'project'], '💼'],
  [['sport', 'заряд', 'спорт', 'трениров'], '🏃'],
  [['walk', 'прогул'], '🚶'],
  [['food', 'еда', 'кухн', 'готов'], '🍽'],
  [['out', 'выход', 'музей', 'поездк', 'город'], '🧭'],
  [['social', 'call', 'созвон', 'общен', 'звон', 'друз'], '💬'],
  [['home', 'быт', 'гигиен', 'дом'], '🧼'],
  [['rest', 'отдых'], '☕'],
];

export function categoryIcon(id: string, name?: string): string {
  const s = `${id} ${name ?? ''}`.toLowerCase();
  return RULES.find(([keys]) => keys.some((k) => s.includes(k)))?.[1] ?? '•';
}

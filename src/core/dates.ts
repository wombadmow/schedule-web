// Даты как строки YYYY-MM-DD в местном времени — без часовых поясов и сюрпризов UTC.
export const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const today = () => iso(new Date());
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const isValidDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(parse(s)) === s;
export const isValidTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const nowHHMM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const WD = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];
export const weekdayCode = (s: string) => WD[parse(s).getDay()];
const fmtLong = new Intl.DateTimeFormat('ru', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = new Intl.DateTimeFormat('ru', { weekday: 'short', day: 'numeric', month: 'short' });
export const longTitle = (s: string) => {
  const t = fmtLong.format(parse(s));
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const shortTitle = (s: string) => fmtShort.format(parse(s));
export const mondayOf = (s: string) => {
  const d = parse(s).getDay();
  return addDays(s, d === 0 ? -6 : 1 - d);
};

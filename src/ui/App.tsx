import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Data } from '../core/model';
import { load, save, askPersist } from '../store';
import { topUpRules } from '../core/importer';
import { today } from '../core/dates';
import { TodayScreen } from './Today';
import { DaysScreen } from './Days';
import { BalanceScreen } from './Balance';
import { FriendsScreen } from './Friends';
import { SettingsScreen } from './Settings';
import { openIncoming } from './files';

export type Update = (f: (d: Data) => Data) => void;
type Tab = 'today' | 'days' | 'balance' | 'friends' | 'settings';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Сегодня', icon: '☀️' },
  { key: 'days', label: 'Дни', icon: '📅' },
  { key: 'balance', label: 'Баланс', icon: '💜' },
  { key: 'friends', label: 'Друзья', icon: '👥' },
  { key: 'settings', label: 'Настройки', icon: '⚙️' },
];

export function App() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [date, setDate] = useState(today());
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    load().then((d) => setData(topUpRules(d))).catch((e) => setError(String(e)));
    askPersist();
  }, []);
  useEffect(() => {
    if (data) save(data).catch((e) => setToast(`Не удалось сохранить: ${e}`));
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const update: Update = useMemo(() => (f) => setData((d) => (d ? f(d) : d)), []);
  const onFile = async (file: File) => {
    const res = await openIncoming(file, update);
    setToast(res.message);
    if (res.kind === 'friend') setTab('friends');
    if (res.kind === 'schedule') { setTab('today'); if (res.date) setDate(res.date); }
  };

  if (error) return <div class="page"><div class="card err">Хранилище браузера недоступно: {error}. В Safari проверьте, что не включён режим «Частный доступ».</div></div>;
  if (!data) return <div class="page muted">Загрузка…</div>;

  return (
    <div class="app">
      <main class="page">
        {tab === 'today' && <TodayScreen data={data} update={update} date={date} setDate={setDate} onFile={onFile} />}
        {tab === 'days' && <DaysScreen data={data} open={(d) => { setDate(d); setTab('today'); }} />}
        {tab === 'balance' && <BalanceScreen data={data} update={update} />}
        {tab === 'friends' && <FriendsScreen data={data} update={update} onFile={onFile} toast={setToast} />}
        {tab === 'settings' && <SettingsScreen data={data} update={update} onFile={onFile} toast={setToast} />}
      </main>
      {toast && <div class="toast" role="status">{toast}</div>}
      <nav class="tabs">
        {TABS.map((t) => (
          <button key={t.key} class={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)} aria-current={tab === t.key}>
            <span aria-hidden="true">{t.icon}</span>{t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

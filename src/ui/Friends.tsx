import { useRef } from 'preact/hooks';
import type { Data } from '../core/model';
import { NEEDS } from '../core/model';
import { shortTitle, today } from '../core/dates';
import { dayStats, streaks } from '../core/progress';
import { buildFriendFile, summary, type FriendFile } from '../core/friends';
import { creatureByKey, petImage } from '../core/pets';
import type { Update } from './App';
import { shareFile } from './files';

export function FriendsScreen({ data, update, onFile, toast }: { data: Data; update: Update; onFile: (f: File) => void; toast: (s: string) => void }) {
  const s = data.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const setS = (p: Partial<Data['settings']>) => update((d) => ({ ...d, settings: { ...d.settings, ...p } }));
  const t = today();
  const stats = dayStats(data.items);
  const my7 = summary(stats, t, 7);
  const my30 = summary(stats, t, 30);
  const mySt = streaks(stats, t, s.graceFrom);
  const send = async () => {
    const f = buildFriendFile(data);
    const safe = f.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 20);
    toast(await shareFile(`raspisanie-drug-${safe}.json`, JSON.stringify(f, null, 2), 'application/json', 'Мои показатели'));
  };
  return (
    <>
      <header class="bar"><h1>Друзья</h1></header>
      <div class="card">
        <h2>Мой файл для друзей</h2>
        <label>Как меня видят друзья<input value={s.friendName} maxLength={40} onInput={(e) => setS({ friendName: (e.target as HTMLInputElement).value })} /></label>
        <label class="row gap mid"><input type="checkbox" checked disabled /> Выполнение, серия и питомцы</label>
        <label class="row gap mid"><input type="checkbox" checked={s.shareNeeds} onChange={(e) => setS({ shareNeeds: (e.target as HTMLInputElement).checked })} /> Шкала довольства</label>
        <label class="row gap mid"><input type="checkbox" checked={s.sharePlan} onChange={(e) => setS({ sharePlan: (e.target as HTMLInputElement).checked })} /> План на 7 дней (без скрытых категорий)</label>
        <p class="muted small">Заметки, причины и оценки дня в файл не попадают. Файл уходит только тому, кому вы его отправите.</p>
        <div class="row gap">
          <button onClick={send}>Отправить свой файл</button>
          <button class="outline" onClick={() => fileRef.current?.click()}>Открыть файл друга</button>
          <input ref={fileRef} type="file" hidden accept=".json,application/json" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) onFile(f); (e.target as HTMLInputElement).value = ''; }} />
        </div>
      </div>
      <h2 class="pad">Сравнение</h2>
      {data.friends.length === 0 && <p class="muted">Пока пусто. Попросите друга прислать свой файл (из Android-приложения или этой страницы) и откройте его кнопкой выше.</p>}
      {data.friends.map((fr) => {
        const f = fr.file as FriendFile;
        const st = f.days.map((d) => ({ ...d }));
        const s7 = summary(st, f.to, 7);
        const s30 = summary(st, f.to, 30);
        return (
          <div class="card" key={fr.id}>
            <div class="row gap mid">
              {(f.pets ?? []).map((k) => creatureByKey(k)).filter(Boolean).map((c) => <img key={c!.key} class="mini" src={petImage(c!, 'happy')} alt={c!.title} />)}
              <div class="grow"><b>{f.name}</b><small class="muted block">данные на {shortTitle(f.to)} · получено {shortTitle(new Date(fr.receivedAt).toISOString().slice(0, 10))}</small></div>
              <button class="link" onClick={() => confirm(`Удалить ${f.name}?`) && update((d) => ({ ...d, friends: d.friends.filter((x) => x.id !== fr.id) }))}>Удалить</button>
            </div>
            <table class="cmp">
              <thead><tr><th /><th>я</th><th>{f.name}</th></tr></thead>
              <tbody>
                <tr><td>Выполнение, 7 дней</td><td>{my7.percent ?? '—'}{my7.percent !== null && ' %'}</td><td>{s7.percent ?? '—'}{s7.percent !== null && ' %'}</td></tr>
                <tr><td>Успешных дней из 30</td><td>{my30.successfulDays}</td><td>{s30.successfulDays}</td></tr>
                <tr><td>Серия</td><td>🔥 {mySt.current}</td><td>🔥 {f.streak}</td></tr>
                {f.satisfaction !== undefined && <tr><td>Довольство</td><td>—</td><td>{f.satisfaction} / 100</td></tr>}
              </tbody>
            </table>
            {f.needs && <p class="muted small">{NEEDS.filter((n) => f.needs![n.key] !== undefined).map((n) => `${n.title} ${f.needs![n.key]}`).join(' · ')}</p>}
            {f.plan && f.plan.length > 0 && (
              <details>
                <summary>План на 7 дней ({f.plan.length})</summary>
                <ul class="plan">{f.plan.map((p, k) => <li key={k}><span class="muted">{shortTitle(p.date)} {p.start}{p.end ? `–${p.end}` : ''}</span> {p.title}</li>)}</ul>
              </details>
            )}
          </div>
        );
      })}
    </>
  );
}

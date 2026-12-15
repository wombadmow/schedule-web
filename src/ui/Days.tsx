import type { Data } from '../core/model';
import { shortTitle, today } from '../core/dates';
import { dayStats, isSuccessful, streaks } from '../core/progress';
import { nextUnlock } from '../core/pets';
import { successfulDays } from '../core/friends';

export function DaysScreen({ data, open }: { data: Data; open: (d: string) => void }) {
  const stats = dayStats(data.items);
  const t = today();
  const st = streaks(stats, t, data.settings.graceFrom);
  const nu = nextUnlock(successfulDays(stats));
  const dates = [...new Set(stats.map((s) => s.date).concat(Object.keys(data.days)))].sort();
  return (
    <>
      <header class="bar"><h1>Дни</h1></header>
      <div class="card">
        <b>🔥 Серия {st.current}</b> · рекорд {st.best}{st.successPercent !== null ? ` · успешных дней ${st.successPercent} %` : ''}
        {nu && <p class="muted small">До набора «{nu.title}»: ещё {nu.left} усп. дн.</p>}
        <p class="muted small">Успешный день — выполнено не меньше 70 % пунктов. Дни без пунктов серию не прерывают.</p>
      </div>
      {dates.length === 0 && <p class="muted">Пока нет ни одного дня. Импортируйте расписание в Настройках или добавьте пункт на «Сегодня».</p>}
      <ul class="days">
        {dates.map((d) => {
          const s = stats.find((x) => x.date === d);
          const pct = s && s.total ? Math.round(((s.done - s.partial * 0.5) * 100) / s.total) : null;
          return (
            <li key={d}>
              <button class={`day ${d === t ? 'today' : ''} ${d < t ? 'past' : ''}`} onClick={() => open(d)}>
                <span class="grow">{shortTitle(d)}{data.days[d]?.title ? ` — ${data.days[d].title}` : ''}</span>
                <span class="muted">{s ? `${s.done}/${s.total}` : '—'}</span>
                {s && d <= t && <span class={`badge ${isSuccessful(s) ? 'good' : 'warn'}`}>{pct} %</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

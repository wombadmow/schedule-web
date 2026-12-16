import { useState } from 'preact/hooks';
import type { Data, Need } from '../core/model';
import { NEEDS } from '../core/model';
import { addDays, nowHHMM, shortTitle, today } from '../core/dates';
import { effectsOf, wellbeing } from '../core/progress';
import { roleOf, CREATURES } from '../core/pets';
import type { Update } from './App';

export function BalanceScreen({ data, update }: { data: Data; update: Update }) {
  const t = today();
  const w = wellbeing(data, t, 27, nowHHMM());
  const [rd, setRd] = useState(t);
  const rating = data.days[rd]?.selfRating;
  const setRating = (n: number) => update((d) => ({ ...d, days: { ...d.days, [rd]: { ...d.days[rd], selfRating: d.days[rd]?.selfRating === n ? undefined : n } } }));
  const bump = (id: string, k: Need, delta: number) =>
    update((d) => ({ ...d, categories: d.categories.map((c) => (c.id !== id ? c : { ...c, effects: { ...effectsOf(c), [k]: Math.max(-20, Math.min(20, (effectsOf(c)[k] ?? 0) + delta)) } })) }));
  return (
    <>
      <header class="bar"><h1>Баланс</h1></header>
      <div class="card">
        <h2>Довольство: {w.satisfaction} / 100</h2>
        {NEEDS.map((n) => (
          <div class="need" key={n.key}>
            <span>{n.title}</span>
            <b><i class={w.needs[n.key] < 30 ? 'low' : ''} style={{ width: `${w.needs[n.key]}%` }} /></b>
            <em>{w.needs[n.key]}</em>
          </div>
        ))}
        {w.hint && <p class="hint">{w.hint}</p>}
      </div>
      <div class="card">
        <h2>Как прошёл день?</h2>
        <div class="chips scroll rtl">
          {Array.from({ length: 14 }, (_, k) => addDays(t, -k)).map((d, k) => (
            <button key={d} class={rd === d ? 'on' : ''} onClick={() => setRd(d)}>
              {k === 0 ? 'сегодня' : k === 1 ? 'вчера' : shortTitle(d)}{data.days[d]?.selfRating ? ` · ${data.days[d].selfRating}` : ''}
            </button>
          ))}
        </div>
        <div class="chips">
          {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => (
            <button key={n} class={rating === n ? 'on' : ''} onClick={() => setRating(n)}>{n}</button>
          ))}
        </div>
      </div>
      <h2 class="pad">Категории</h2>
      {data.categories.length === 0 && <p class="muted">Категорий пока нет — они приходят из импортированного расписания.</p>}
      {data.categories.map((c) => {
        const ef = effectsOf(c);
        const role = roleOf(ef);
        return (
          <details class="card" key={c.id}>
            <summary>
              <b>{c.name}</b>
              <span class="muted small block">
                {NEEDS.filter((n) => ef[n.key]).map((n) => `${n.title} ${ef[n.key]! > 0 ? '+' : ''}${ef[n.key]}`).join(' · ') || 'не влияет'}
                {' · '}питомец: {role ? CREATURES.find((x) => x.key === role)!.title : 'ничей'}
              </span>
            </summary>
            {NEEDS.map((n) => (
              <div class="row gap mid" key={n.key}>
                <span class="grow">{n.title}</span>
                <button class="outline sm" onClick={() => bump(c.id, n.key, -1)} aria-label={`Уменьшить ${n.title}`}>−</button>
                <b class="num">{ef[n.key] ?? 0}</b>
                <button class="outline sm" onClick={() => bump(c.id, n.key, 1)} aria-label={`Увеличить ${n.title}`}>+</button>
              </div>
            ))}
            <label class="row gap mid">
              <input type="checkbox" checked={c.share !== false} onChange={(e) => update((d) => ({ ...d, categories: d.categories.map((x) => (x.id === c.id ? { ...x, share: (e.target as HTMLInputElement).checked } : x)) }))} />
              Показывать друзьям в плане
            </label>
          </details>
        );
      })}
    </>
  );
}

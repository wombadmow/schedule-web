import { useEffect, useRef, useState } from 'preact/hooks';
import { Fragment } from 'preact';
import type { Data, Item, ItemState } from '../core/model';
import { MISS_REASONS, stateOf } from '../core/model';
import { addDays, longTitle, minutes, nowHHMM, today } from '../core/dates';
import { dayStats, isSuccessful, streaks } from '../core/progress';
import { justUnlocked, needsAttention, nextUnlock, petImage, petStates, phrase } from '../core/pets';
import { successfulDays } from '../core/friends';
import { newId } from '../core/importer';
import type { Update } from './App';

function useNow() {
  const [now, setNow] = useState(nowHHMM());
  useEffect(() => {
    const t = setInterval(() => setNow(nowHHMM()), 20000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const plural = (n: number, one: string, few: string, many: string) =>
  n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

export function TodayScreen({ data, update, date, setDate, onFile }: { data: Data; update: Update; date: string; setDate: (d: string) => void; onFile: (f: File) => void }) {
  const now = useNow();
  const isToday = date === today();
  const list = data.items.filter((i) => i.date === date).sort((a, b) => a.start.localeCompare(b.start));
  const meta = data.days[date];
  const cats = new Map(data.categories.map((c) => [c.id, c]));
  const [editing, setEditing] = useState<Item | null>(null);
  const [asking, setAsking] = useState<{ item: Item; state: ItemState } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const current = isToday ? list.find((i) => !i.done && minutes(i.start) <= minutes(now) && minutes(i.end ?? i.start) + (i.end ? 0 : 30) > minutes(now)) : undefined;
  const next = isToday ? list.find((i) => !i.done && minutes(i.start) > minutes(now)) : undefined;
  const done = list.filter((i) => i.done).length;

  const setState = (item: Item, s: ItemState, reason?: string) =>
    update((d) => ({
      ...d,
      items: d.items.map((i) => (i.id !== item.id ? i : {
        ...i, done: s === 'done' || s === 'partial', partial: s === 'partial', missed: s === 'missed',
        reason: s === 'missed' || s === 'partial' ? reason ?? i.reason : undefined,
      })),
    }));
  const pick = (item: Item, s: ItemState) => {
    if (stateOf(item) === s) return setState(item, 'none');
    if (s === 'missed' || s === 'partial') setAsking({ item, state: s });
    setState(item, s);
  };

  return (
    <>
      <header class="bar">
        <button class="icon" onClick={() => setDate(addDays(date, -1))} aria-label="Предыдущий день">‹</button>
        <div class="grow center">
          <h1>{longTitle(date)}</h1>
          {!isToday && <button class="link" onClick={() => setDate(today())}>к сегодня</button>}
        </div>
        <button class="icon" onClick={() => setDate(addDays(date, 1))} aria-label="Следующий день">›</button>
      </header>
      {meta?.title && <h2 class="daytitle">{meta.title}</h2>}
      {meta?.main && <div class="mainplate"><span aria-label="Главное дня">🎯</span> {meta.main}</div>}
      {meta?.notes && (
        <ul class="daynotes">
          {noteLines(meta.notes).map(([icon, text], k) => <li key={k}><span aria-hidden="true">{icon}</span>{text}</li>)}
        </ul>
      )}

      {(current || next) && (
        <div class="card now">
          {current && <div><small>Сейчас{current.end ? ` · до ${current.end}` : ''}</small><b>{current.title}</b></div>}
          {next && <div><small>Дальше в {next.start}</small><span>{next.title}</span></div>}
        </div>
      )}
      {list.length > 0 && (
        <div class="progress" role="progressbar" aria-valuenow={done} aria-valuemax={list.length}>
          <i style={{ width: `${(done * 100) / list.length}%` }} />
          <span>{done === list.length ? 'Всё сделано ✓' : `Выполнено ${done} из ${list.length}`}</span>
        </div>
      )}
      {isToday && list.length > 0 && <PetsCard data={data} list={list} now={now} update={update} />}

      {list.length === 0 && (
        <div class="card empty">
          <p>На этот день пунктов нет.</p>
          <button onClick={() => setEditing(blank(date))}>Добавить пункт</button>{' '}
          <button class="outline" onClick={() => fileRef.current?.click()}>Импорт из файла</button>
          <input ref={fileRef} type="file" hidden onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) onFile(f); }} />
        </div>
      )}
      <ul class="items">
        {list.map((i, idx) => {
          const c = i.category ? cats.get(i.category) : undefined;
          const s = stateOf(i);
          const part = partOfDay(i.start);
          const head = idx === 0 || partOfDay(list[idx - 1].start) !== part;
          const inPart = head ? list.filter((x) => partOfDay(x.start) === part) : [];
          return (
            <Fragment key={i.id}>
            {head && <li class="part" role="heading" aria-level={3}><span>{part}</span><small>{inPart.filter((x) => x.done).length}/{inPart.length}</small></li>}
            <li class={`item ${s} ${i === current ? 'cur' : ''}`}>
              <span class="dot" style={{ background: c?.color ?? '#ccc' }} aria-label={c?.name ?? 'Без категории'} />
              <button class="body" onClick={() => setEditing(i)}>
                <span class="time">{i.start}{i.end ? `–${i.end}` : ''}</span>
                <span class="title">{i.title}</span>
                {(c || i.location) && <span class="sub">{[c?.name, i.location].filter(Boolean).join(' · ')}</span>}
                {i.reason && <span class="sub">Причина: {i.reason}</span>}
              </button>
              <div class="seg" role="radiogroup" aria-label="Отметка">
                {(['missed', 'partial', 'done'] as ItemState[]).map((v, k) => (
                  <button key={v} role="radio" aria-checked={s === v} class={s === v ? `on ${v}` : ''} onClick={() => pick(i, v)}>
                    {['нет', '½', 'да'][k]}
                  </button>
                ))}
              </div>
            </li>
            </Fragment>
          );
        })}
      </ul>
      <button class="fab" onClick={() => setEditing(blank(date))} aria-label="Добавить пункт">+</button>

      {editing && <Editor data={data} item={editing} onClose={() => setEditing(null)} update={update} />}
      {asking && (
        <div class="sheet" onClick={() => setAsking(null)}>
          <div class="sheet-body" onClick={(e) => e.stopPropagation()}>
            <h2>{asking.state === 'missed' ? 'Что помешало?' : 'Что помешало сделать полностью?'}</h2>
            <div class="chips">
              {MISS_REASONS.map((r) => <button key={r} onClick={() => { setState(asking.item, asking.state, r); setAsking(null); }}>{r}</button>)}
            </div>
            <button class="link" onClick={() => setAsking(null)}>Пропустить</button>
          </div>
        </div>
      )}
    </>
  );
}

function PetsCard({ data, list, now, update }: { data: Data; list: Item[]; now: string; update: Update }) {
  const stats = dayStats(data.items);
  const t = today();
  const y = stats.find((s) => s.date === addDays(t, -1));
  const ok = successfulDays(stats);
  const st = streaks(stats, t, data.settings.graceFrom);
  const pets = petStates(list, data.categories, now, y ? isSuccessful(y) : null, data.settings.petChoice, ok);
  const worst = needsAttention(pets);
  const speaker = worst ?? pets.find((p) => p.mood);
  const fresh = justUnlocked(data.settings.petsSeenDays, ok);
  const nu = nextUnlock(ok);
  return (
    <div class="card pets">
      <div class="row">
        {pets.map((p) => (
          <div key={p.role} class="pet">
            <img src={petImage(p.creature, p.mood)} alt={`${p.creature.title}`} class={p.mood ? '' : 'dim'} />
            <b>{p.creature.title}</b>
            <small>{p.total ? `${p.done} из ${p.total}` : 'нет дел'}</small>
          </div>
        ))}
      </div>
      <p>{st.recovering && worst ? 'Вчера не получилось — бывает. Серия жива, главное — не пропустить второй день подряд.'
        : speaker ? `${speaker.creature.title}: «${phrase(speaker)}»` : 'Сегодня у всех выходной.'}</p>
      <small class="muted">🔥 {st.current} · рекорд {st.best}{st.successPercent !== null ? ` · успешных дней ${st.successPercent} %` : ''}</small>
      {fresh.length > 0 ? (
        <div class="unlock">🎉 Открыты новые питомцы: {fresh.map((f) => f.title).join(', ')}. Выбрать — в Настройках.
          <button class="link" onClick={() => update((d) => ({ ...d, settings: { ...d.settings, petsSeenDays: ok } }))}>Ок</button></div>
      ) : nu && <small class="muted block">До набора «{nu.title}»: ещё {nu.left} {plural(nu.left, 'успешный день', 'успешных дня', 'успешных дней')}</small>}
    </div>
  );
}

/** Заметка дня по строкам со значками: погода, запасной день, поезд… */
function noteLines(notes: string): [string, string][] {
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  return notes.split('\n').flatMap((l) => l.split('; ')).map((l) => l.trim()).filter(Boolean).map((raw) => {
    const low = raw.toLowerCase();
    if (low.startsWith('погода:')) return ['🌤', cap(raw.slice(raw.indexOf(':') + 1).trim())];
    if (low.startsWith('запасной день')) return ['↺', cap(raw)];
    if (low.includes('поезд')) return ['🚆', raw];
    if (low.includes('перенос')) return ['↪', raw];
    return ['•', cap(raw)];
  });
}

const blank = (date: string): Item => ({ id: '', date, start: nowHHMM().slice(0, 3) + '00', title: '' });

function Editor({ data, item, onClose, update }: { data: Data; item: Item; onClose: () => void; update: Update }) {
  const [v, setV] = useState<Item>(item);
  const isNew = !item.id;
  const set = (p: Partial<Item>) => setV((x) => ({ ...x, ...p }));
  const valid = v.title.trim() && /^\d\d:\d\d$/.test(v.start) && (!v.end || v.end >= v.start);
  const saveIt = () => {
    if (!valid) return;
    const clean: Item = { ...v, title: v.title.trim(), end: v.end || undefined, category: v.category || undefined, note: v.note?.trim() || undefined, location: v.location?.trim() || undefined };
    update((d) => ({ ...d, items: isNew ? d.items.concat({ ...clean, id: newId() }) : d.items.map((i) => (i.id === v.id ? clean : i)) }));
    onClose();
  };
  const del = () => {
    if (!confirm(`Удалить «${item.title}»?`)) return;
    update((d) => ({
      ...d,
      items: d.items.filter((i) => i.id !== item.id),
      // Удалённое вхождение повтора не должно вернуться при продлении.
      rules: item.ruleUid ? d.rules.map((r) => (r.uid === item.ruleUid ? { ...r, except: [...(r.except ?? []), item.date] } : r)) : d.rules,
    }));
    onClose();
  };
  return (
    <div class="sheet" onClick={onClose}>
      <form class="sheet-body" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); saveIt(); }}>
        <h2>{isNew ? 'Новый пункт' : 'Пункт'}{item.ruleUid ? ' (повтор)' : ''}</h2>
        <label>Название<input value={v.title} onInput={(e) => set({ title: (e.target as HTMLInputElement).value })} required maxLength={200} /></label>
        <div class="row gap">
          <label>Дата<input type="date" value={v.date} onInput={(e) => set({ date: (e.target as HTMLInputElement).value })} /></label>
          <label>Начало<input type="time" value={v.start} onInput={(e) => set({ start: (e.target as HTMLInputElement).value })} required /></label>
          <label>Конец<input type="time" value={v.end ?? ''} onInput={(e) => set({ end: (e.target as HTMLInputElement).value })} /></label>
        </div>
        <label>Категория
          <select value={v.category ?? ''} onChange={(e) => set({ category: (e.target as HTMLSelectElement).value })}>
            <option value="">Без категории</option>
            {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>Место<input value={v.location ?? ''} onInput={(e) => set({ location: (e.target as HTMLInputElement).value })} /></label>
        <label>Заметка<textarea value={v.note ?? ''} onInput={(e) => set({ note: (e.target as HTMLTextAreaElement).value })} /></label>
        {!isNew && <label>Как прошло<textarea value={v.review ?? ''} onInput={(e) => set({ review: (e.target as HTMLTextAreaElement).value || undefined })} /></label>}
        <div class="row gap end">
          {!isNew && <button type="button" class="danger" onClick={del}>Удалить</button>}
          <span class="grow" />
          <button type="button" class="outline" onClick={onClose}>Отмена</button>
          <button type="submit" disabled={!valid}>Сохранить</button>
        </div>
      </form>
    </div>
  );
}

/** Части дня: длинный список читается порциями (закон Миллера, принцип близости). */
export function partOfDay(start: string): string {
  const h = Number(start.slice(0, 2));
  return h < 12 ? 'Утро' : h < 18 ? 'День' : 'Вечер';
}

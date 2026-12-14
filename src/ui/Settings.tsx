import { useEffect, useRef, useState } from 'preact/hooks';
import type { Data } from '../core/model';
import { dayStats } from '../core/progress';
import { successfulDays } from '../core/friends';
import { chosen, CREATURES, FAMILIES, isUnlocked, petImage, ROLES } from '../core/pets';
import type { Update } from './App';
import { backup } from './files';
import { emptyData } from '../store';

export function SettingsScreen({ data, update, onFile, toast }: { data: Data; update: Update; onFile: (f: File) => void; toast: (s: string) => void }) {
  const ok = successfulDays(dayStats(data.items));
  const fileRef = useRef<HTMLInputElement>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted).catch(() => {}); }, []);
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
  return (
    <>
      <header class="bar"><h1>Настройки</h1></header>
      {!standalone && (
        <div class="card hint">
          <b>Установить на экран «Домой»</b>
          <p class="small">iPhone: в Safari нажмите «Поделиться» → «На экран „Домой“». Android: меню браузера → «Установить приложение». Так страница работает без интернета и браузер не удалит ваши данные.</p>
        </div>
      )}
      <div class="card">
        <h2>Данные</h2>
        <div class="row gap">
          <button onClick={() => fileRef.current?.click()}>Импорт</button>
          <button class="outline" onClick={async () => toast(await backup(data))}>Экспорт (резервная копия)</button>
          <input ref={fileRef} type="file" hidden onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) onFile(f); (e.target as HTMLInputElement).value = ''; }} />
        </div>
        <p class="muted small">
          Все данные хранятся только в этом браузере на этом устройстве. Сервера нет: страница ничего никуда не отправляет.
          {persisted === false && ' Браузер пока не гарантирует сохранность — установите страницу на экран «Домой» и делайте экспорт.'}
        </p>
        <p class="muted small">Импорт понимает тот же формат, что и Android-приложение. Резервную копию отсюда можно открыть в приложении и наоборот.</p>
      </div>
      <div class="card">
        <h2>Питомцы</h2>
        <p class="muted small">Успешных дней всего: {ok}. {FAMILIES.filter((f) => f.unlock > 0).map((f) => `${f.title} — с ${f.unlock}`).join(', ')}. Открытое не закрывается.</p>
        {ROLES.map((r) => {
          const cur = chosen(r.key, data.settings.petChoice, ok);
          return (
            <div key={r.key}>
              <small class="muted">За {r.cares}</small>
              <div class="picker" role="radiogroup">
                {CREATURES.filter((c) => c.role === r.key).map((c) => {
                  const open = isUnlocked(c, ok);
                  const fam = FAMILIES.find((f) => f.key === c.family)!;
                  return (
                    <button key={c.key} role="radio" aria-checked={c === cur} disabled={!open} class={c === cur ? 'on' : ''}
                      onClick={() => update((d) => ({ ...d, settings: { ...d.settings, petChoice: { ...d.settings.petChoice, [r.key]: c.key } } }))}>
                      <img src={petImage(c, 'happy')} alt="" class={open ? '' : 'dim'} />
                      <span>{c.title}</span>
                      {!open && <small>🔒 {fam.unlock - ok} дн.</small>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div class="card">
        <h2>Чего здесь нет</h2>
        <p class="muted small">Напоминания: без сервера iPhone не может прислать уведомление, когда страница закрыта. Виджеты и помидор пока есть только в Android-приложении.</p>
      </div>
      <div class="card">
        <button class="danger" onClick={() => {
          if (confirm('Удалить все данные в этом браузере? Сначала сделайте экспорт, иначе их не вернуть.')) update(() => emptyData());
        }}>Удалить все данные</button>
      </div>
    </>
  );
}

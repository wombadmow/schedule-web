# Расписание — веб-версия

Распорядок дня в браузере (PWA) для iPhone и компьютера. Сервера нет: все данные хранятся только в браузере
на устройстве (IndexedDB), обмен — файлами (тот же формат `schedule-import` v1 и `schedule-friend` v1, что у Android-приложения).

- `npm ci && npm run dev` — разработка; `npx vitest run` — тесты; `npx vite build` — сборка в `dist/`.
- Публикация: GitHub Actions → GitHub Pages (`.github/workflows/pages.yml`).
- Рисунки питомцев генерирует `tools/make_pets.py` из репозитория приложения.

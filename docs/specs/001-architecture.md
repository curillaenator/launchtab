# 001. Архитектура нового приложения

Статус: утверждена. Дата: 2026-12-19.

## Структура workspace

```text
legacy/               старое приложение, включая legacy/kit/*
web/                  новое приложение
packages/ui/          @launchtab/ui: shadcn/ui, темы
packages/editor/      @launchtab/editor: TipTap 3
packages/firebase/    @launchtab/firebase: SDK, типы, запросы, тесты правил
firestore.rules
docs/
```

Зависимости направлены в одну сторону: `web` → `editor` → `ui`, `web` → `firebase`. Пакеты `ui` и `editor` ничего не знают о Firebase: сохранение картинок и шифрование передаются редактору снаружи.

## Замены

| Было | Стало |
|---|---|
| webpack, Babel | Vite |
| Yarn 3 | pnpm workspaces |
| effector | Zustand для состояния интерфейса |
| effector для данных сервера, `localStorage` | TanStack Query и постоянный кэш Firestore |
| styled-components, SCSS | Tailwind CSS 4 |
| `@launch-ui/*` | shadcn/ui |
| `@svgr/webpack` | `vite-plugin-svgr` |
| TipTap 2 | TipTap 3 |
| Firebase SDK 9 | Firebase SDK 13 |

## Решения

- Данные сервера не копируются в Zustand. Там только состояние интерфейса: выбранная группа, открытые панели, черновик настроек.
- Редактор загружается отдельным чанком: сейчас весь JS весит около 880 КБ в gzip и грузится сразу.
- Realtime Database из конфигурации убирается: код её не использует.
- 8 цветовых тем старого приложения становятся наборами CSS-переменных shadcn.
- Фигурные скругления (`@launch-ui/shape`) не переносятся. Углы в новом приложении: только обычный `border-radius` через классы Tailwind.
- Интерфейс на русском и английском с переключением.
- Иконки старого приложения остаются собственными SVG.

## Откат

`legacy/` содержит свой `firebase.json` только с настройками Hosting. Правила Firestore лежат в корне в одном экземпляре, иначе деплой старого приложения мог бы затереть новые.

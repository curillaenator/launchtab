# LaunchTab

Личная стартовая страница браузера: группы сохранённых ссылок и заметки с rich-text редактором.

Рабочий адрес: https://launchtab-81b06.web.app. План и текущий этап: [docs/roadmap.md](docs/roadmap.md). Код прежней версии пока лежит в [legacy/](legacy/README.md).

## Запуск

Нужны Node.js 22.22 или новее и pnpm.

```bash
pnpm install
pnpm emulators   # вход и база для разработки, в отдельном терминале
pnpm dev         # http://localhost:5173
```

Эмулятору нужна Java. Для сборки рабочей версии нужен `web/.env.production`, образец в `web/.env.example`.

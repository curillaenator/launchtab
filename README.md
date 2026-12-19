# LaunchTab

Личная стартовая страница браузера: группы сохранённых ссылок и заметки с rich-text редактором.

Приложение переписывается с нуля, план: [docs/roadmap.md](docs/roadmap.md). Пока [опубликована](https://launchtab-81b06.web.app/) старая версия, её код лежит в [legacy/](legacy/README.md).

## Запуск

Нужны Node.js 22.22 или новее и pnpm.

```bash
pnpm install
pnpm legacy:dev
```

Старому приложению нужен файл `legacy/.env` с настройками Firebase.

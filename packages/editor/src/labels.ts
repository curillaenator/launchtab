import type { CalloutKind, CellFill, TextColor } from './colors';
import type { ImageProblem } from './images/compress';
import type { InsertId } from './menu/insertItems';
import type { SecretBlockLabels } from './secretBlock/context';

export type EditorLanguage = 'ru' | 'en';

export interface EditorLabels {
  text: string;
  toolbar: string;
  blockTools: string;
  unsupported: string;
  close: string;
  copy: string;
  copied: string;
  undo: string;
  redo: string;
  textType: string;
  paragraph: string;
  heading: (level: number) => string;
  bold: string;
  italic: string;
  underline: string;
  strike: string;
  inlineCode: string;
  color: string;
  defaultColor: string;
  colors: Record<TextColor, string>;
  bulletList: string;
  orderedList: string;
  taskList: string;
  taskDone: (text: string) => string;
  align: string;
  alignments: Record<'left' | 'center' | 'right' | 'justify', string>;
  insert: string;
  insertItems: Record<InsertId, string>;
  nothingFound: string;
  outerBlock: string;
  deleteBlock: string;
  link: {
    button: string;
    add: string;
    edit: string;
    address: string;
    addressHint: string;
    addressError: string;
    text: string;
    save: string;
    open: string;
    change: string;
    remove: string;
  };
  noteLink: { title: string; search: string; empty: string; untitled: string; change: string };
  emoji: { title: string; search: string; loading: string; error: string };
  calloutKind: string;
  calloutKinds: Record<CalloutKind, string>;
  code: { language: string; auto: string };
  contents: { title: string; defaultTitle: string; empty: string; show: string; hide: string };
  columns: {
    add: string;
    delete: string;
    moveLeft: string;
    moveRight: string;
    wide: string;
  };
  table: {
    row: string;
    column: string;
    cells: string;
    rowAbove: string;
    rowBelow: string;
    deleteRow: string;
    headerRow: string;
    columnLeft: string;
    columnRight: string;
    deleteColumn: string;
    headerColumn: string;
    merge: string;
    split: string;
    fill: string;
    noFill: string;
    fills: Record<CellFill, string>;
  };
  image: {
    image: string;
    diagram: string;
    loading: string;
    missing: string;
    open: string;
    width: string;
    alt: string;
    altHint: string;
    zoomIn: string;
    zoomOut: string;
    preparing: string;
    errors: Record<ImageProblem, (name: string) => string>;
    editDiagram: string;
    diagramEditor: string;
    diagramLoading: string;
    diagramTooLarge: string;
    diagramFailed: string;
    diagramNeedsNetwork: string;
    diagramNeedsWidth: string;
  };
  secretBlock: SecretBlockLabels;
}

/** Тексты лежат в чанке редактора, а не в общем словаре: до открытия заметки они не нужны. */
export const EDITOR_LABELS: Record<EditorLanguage, EditorLabels> = {
  ru: {
    text: 'Текст заметки',
    toolbar: 'Форматирование',
    blockTools: 'Действия с блоком',
    unsupported:
      'Заметка записана более новой версией приложения. Обновите страницу, чтобы править её. Сейчас она открыта только для чтения, часть содержимого может быть не видна.',
    close: 'Закрыть',
    copy: 'Копировать',
    copied: 'Скопировано',
    undo: 'Отменить',
    redo: 'Повторить',
    textType: 'Тип текста',
    paragraph: 'Обычный текст',
    heading: (level) => `Заголовок ${level}`,
    bold: 'Жирный',
    italic: 'Курсив',
    underline: 'Подчёркнутый',
    strike: 'Зачёркнутый',
    inlineCode: 'Код в строке',
    color: 'Цвет текста',
    defaultColor: 'Обычный',
    colors: {
      muted: 'Приглушённый',
      danger: 'Красный',
      success: 'Зелёный',
      warning: 'Оранжевый',
      accent: 'Акцентный',
    },
    bulletList: 'Маркированный список',
    orderedList: 'Нумерованный список',
    taskList: 'Список задач',
    taskDone: (text) => `Выполнено: ${text || 'пустая задача'}`,
    align: 'Выравнивание',
    alignments: { left: 'По левому краю', center: 'По центру', right: 'По правому краю', justify: 'По ширине' },
    insert: 'Вставить',
    insertItems: {
      image: 'Картинка',
      diagram: 'Схема',
      table: 'Таблица',
      columns: 'Колонки',
      callout: 'Блок-подсказка',
      code: 'Блок кода',
      quote: 'Цитата',
      divider: 'Разделитель',
      tasks: 'Список задач',
      contents: 'Оглавление',
      noteLink: 'Ссылка на заметку',
      secret: 'Секретный блок',
      emoji: 'Эмодзи',
    },
    nothingFound: 'Ничего не нашлось',
    outerBlock: 'К внешнему блоку',
    deleteBlock: 'Удалить блок',
    link: {
      button: 'Ссылка',
      add: 'Добавить ссылку',
      edit: 'Изменить ссылку',
      address: 'Адрес',
      addressHint: 'Сайт, почта или телефон: example.com, mail@example.com, tel:+79990000000',
      addressError: 'Нужен адрес сайта, почты или телефона.',
      text: 'Текст',
      save: 'Сохранить',
      open: 'Открыть',
      change: 'Изменить',
      remove: 'Убрать ссылку',
    },
    noteLink: {
      title: 'Ссылка на заметку',
      search: 'Найти заметку',
      empty: 'Заметок с таким названием нет.',
      untitled: 'Без названия',
      change: 'Выбрать другую заметку',
    },
    emoji: {
      title: 'Эмодзи',
      search: 'Найти эмодзи',
      loading: 'Загрузка…',
      error: 'Не удалось загрузить список. Проверьте сеть и откройте окно ещё раз.',
    },
    calloutKind: 'Вид подсказки',
    calloutKinds: { info: 'Сведения', warning: 'Внимание', success: 'Успех', error: 'Ошибка' },
    code: { language: 'Язык', auto: 'Определить автоматически' },
    contents: {
      title: 'Название оглавления',
      defaultTitle: 'Содержание',
      empty: 'В заметке пока нет заголовков.',
      show: 'Показать список',
      hide: 'Свернуть список',
    },
    columns: {
      add: 'Добавить колонку справа',
      delete: 'Удалить колонку',
      moveLeft: 'Переставить левее',
      moveRight: 'Переставить правее',
      wide: 'Широкая колонка',
    },
    table: {
      row: 'Строка',
      column: 'Столбец',
      cells: 'Ячейки',
      rowAbove: 'Добавить выше',
      rowBelow: 'Добавить ниже',
      deleteRow: 'Удалить строку',
      headerRow: 'Строка заголовков',
      columnLeft: 'Добавить слева',
      columnRight: 'Добавить справа',
      deleteColumn: 'Удалить столбец',
      headerColumn: 'Столбец заголовков',
      merge: 'Объединить выделенные',
      split: 'Разделить',
      fill: 'Заливка',
      noFill: 'Без заливки',
      fills: {
        muted: 'Светло-серая',
        strong: 'Серая',
        info: 'Синяя',
        success: 'Зелёная',
        warning: 'Оранжевая',
        danger: 'Красная',
      },
    },
    image: {
      image: 'Картинка',
      diagram: 'Схема',
      loading: 'Картинка загружается',
      missing: 'Не удалось загрузить',
      open: 'Открыть на весь экран',
      width: 'Ширина',
      alt: 'Описание',
      altHint: 'Его прочитает экранный диктор. Оно же видно, если картинка не загрузилась.',
      zoomIn: 'Увеличить',
      zoomOut: 'Уменьшить',
      preparing: 'Подготовка картинки…',
      errors: {
        unreadable: (name) => `Не удалось прочитать «${name}». Подойдут JPEG, PNG, WebP и GIF.`,
        gifTooLarge: (name) => `«${name}» больше 1 МБ. GIF нельзя сжать без потери анимации.`,
      },
      editDiagram: 'Изменить схему',
      diagramEditor: 'Редактор схем draw.io',
      diagramLoading: 'Загружается редактор draw.io…',
      diagramTooLarge: 'Схема больше 1 МБ. Уменьшите её или уберите вложенные картинки.',
      diagramFailed: 'Редактор не вернул схему. Попробуйте сохранить ещё раз.',
      diagramNeedsNetwork: 'Редактор схем открывается с сайта draw.io, для него нужна сеть.',
      diagramNeedsWidth: 'Схемы можно править на экране шириной от 768 px. На телефоне их можно только смотреть.',
    },
    secretBlock: {
      title: 'Заголовок, виден без пароля',
      titleHint: 'Шифруется только текст. Заголовок виден всем, кто откроет заметку.',
      text: 'Секретный текст',
      show: 'Показать',
      hide: 'Скрыть',
      copy: 'Скопировать',
      copied: 'Скопировано',
      damaged: 'Секрет повреждён или зашифрован другим ключом.',
    },
  },
  en: {
    text: 'Note text',
    toolbar: 'Formatting',
    blockTools: 'Block actions',
    unsupported:
      'This note was written by a newer version of the app. Reload the page to edit it. For now it is read-only, and some content may be hidden.',
    close: 'Close',
    copy: 'Copy',
    copied: 'Copied',
    undo: 'Undo',
    redo: 'Redo',
    textType: 'Text type',
    paragraph: 'Plain text',
    heading: (level) => `Heading ${level}`,
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    inlineCode: 'Inline code',
    color: 'Text color',
    defaultColor: 'Default',
    colors: { muted: 'Muted', danger: 'Red', success: 'Green', warning: 'Orange', accent: 'Accent' },
    bulletList: 'Bulleted list',
    orderedList: 'Numbered list',
    taskList: 'Task list',
    taskDone: (text) => `Done: ${text || 'empty task'}`,
    align: 'Alignment',
    alignments: { left: 'Left', center: 'Center', right: 'Right', justify: 'Justify' },
    insert: 'Insert',
    insertItems: {
      image: 'Image',
      diagram: 'Diagram',
      table: 'Table',
      columns: 'Columns',
      callout: 'Callout',
      code: 'Code block',
      quote: 'Quote',
      divider: 'Divider',
      tasks: 'Task list',
      contents: 'Table of contents',
      noteLink: 'Link to a note',
      secret: 'Secret block',
      emoji: 'Emoji',
    },
    nothingFound: 'Nothing found',
    outerBlock: 'Go to the outer block',
    deleteBlock: 'Delete block',
    link: {
      button: 'Link',
      add: 'Add a link',
      edit: 'Edit the link',
      address: 'Address',
      addressHint: 'A website, email or phone: example.com, mail@example.com, tel:+15550000000',
      addressError: 'Enter a website, email or phone address.',
      text: 'Text',
      save: 'Save',
      open: 'Open',
      change: 'Edit',
      remove: 'Remove link',
    },
    noteLink: {
      title: 'Link to a note',
      search: 'Find a note',
      empty: 'There are no notes with this name.',
      untitled: 'Untitled',
      change: 'Choose another note',
    },
    emoji: {
      title: 'Emoji',
      search: 'Find an emoji',
      loading: 'Loading…',
      error: 'Could not load the list. Check your connection and open this window again.',
    },
    calloutKind: 'Callout type',
    calloutKinds: { info: 'Info', warning: 'Warning', success: 'Success', error: 'Error' },
    code: { language: 'Language', auto: 'Detect automatically' },
    contents: {
      title: 'Table of contents title',
      defaultTitle: 'Contents',
      empty: 'This note has no headings yet.',
      show: 'Show the list',
      hide: 'Collapse the list',
    },
    columns: {
      add: 'Add a column to the right',
      delete: 'Delete column',
      moveLeft: 'Move left',
      moveRight: 'Move right',
      wide: 'Wide column',
    },
    table: {
      row: 'Row',
      column: 'Column',
      cells: 'Cells',
      rowAbove: 'Add above',
      rowBelow: 'Add below',
      deleteRow: 'Delete row',
      headerRow: 'Header row',
      columnLeft: 'Add to the left',
      columnRight: 'Add to the right',
      deleteColumn: 'Delete column',
      headerColumn: 'Header column',
      merge: 'Merge selected',
      split: 'Split',
      fill: 'Fill',
      noFill: 'No fill',
      fills: { muted: 'Light gray', strong: 'Gray', info: 'Blue', success: 'Green', warning: 'Orange', danger: 'Red' },
    },
    image: {
      image: 'Image',
      diagram: 'Diagram',
      loading: 'The image is loading',
      missing: 'Could not load',
      open: 'Open full screen',
      width: 'Width',
      alt: 'Description',
      altHint: 'Screen readers read it aloud. It is also shown when the image does not load.',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      preparing: 'Preparing the image…',
      errors: {
        unreadable: (name) => `Could not read “${name}”. Use JPEG, PNG, WebP or GIF.`,
        gifTooLarge: (name) =>
          `“${name}” is larger than 1 MB. A GIF cannot be compressed without losing its animation.`,
      },
      editDiagram: 'Edit diagram',
      diagramEditor: 'draw.io diagram editor',
      diagramLoading: 'Loading the draw.io editor…',
      diagramTooLarge: 'The diagram is larger than 1 MB. Make it smaller or remove embedded images.',
      diagramFailed: 'The editor did not return the diagram. Try saving again.',
      diagramNeedsNetwork: 'The diagram editor opens from the draw.io website and needs a connection.',
      diagramNeedsWidth: 'Diagrams can be edited on screens at least 768 px wide. On a phone you can only view them.',
    },
    secretBlock: {
      title: 'Title, visible without a password',
      titleHint: 'Only the text is encrypted. Anyone who opens the note can see the title.',
      text: 'Secret text',
      show: 'Show',
      hide: 'Hide',
      copy: 'Copy',
      copied: 'Copied',
      damaged: 'This secret is damaged or encrypted with another key.',
    },
  },
};

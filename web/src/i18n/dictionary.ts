import type { SecretBlockLabels } from '@launchtab/editor';
import type { ThemeId } from '@launchtab/ui/themes';
import type { AccountError } from '@/account/store';
import type { Language, Mode } from '@/preferences/store';
import type { IconMode } from '@/tabs/icons';
import type { VaultErrorKind } from '@/vault/store';

/** «1 ссылка, 2 ссылки, 5 ссылок» */
function pluralRu(count: number, one: string, few: string, many: string) {
  const form = new Intl.PluralRules('ru').select(count);
  return `${count} ${form === 'one' ? one : form === 'few' ? few : many}`;
}

interface Dictionary {
  common: {
    cancel: string;
    save: string;
    retry: string;
    readError: string;
    loading: string;
    name: string;
    nameRequired: string;
    notifications: string;
  };
  writeError: string;
  navigation: string;
  settings: { title: string; description: string; close: string; theme: string; mode: string; language: string };
  account: {
    title: string;
    description: string;
    signIn: string;
    signInWithGoogle: string;
    signOut: string;
    hideError: string;
    errors: Record<AccountError, string>;
  };
  vault: {
    title: string;
    status: { none: string; locked: string; unlocked: string };
    create: string;
    unlock: string;
    lock: string;
    changePassword: string;
    account: string;
    password: string;
    currentPassword: string;
    newPassword: string;
    repeatPassword: string;
    recoveryCode: string;
    forgotPassword: string;
    createDescription: string;
    unlockDescription: string;
    recoverDescription: string;
    changeDescription: string;
    renewCode: string;
    renewDescription: string;
    passwordHint: string;
    codeTitle: string;
    codeDescription: string;
    copy: string;
    copied: string;
    codeSaved: string;
    done: string;
    unavailable: string;
    errors: Record<VaultErrorKind, string>;
  };
  secretBlock: SecretBlockLabels;
  themes: Record<ThemeId, string>;
  modes: Record<Mode, string>;
  starterSet: { groupName: string; spaceName: string };
  tabs: {
    guestTitle: string;
    guestText: string;
    groups: string;
    addGroup: string;
    createGroup: string;
    renameGroup: string;
    groupMenu: (name: string) => string;
    deleteGroupTitle: (name: string) => string;
    deleteGroupText: (count: number) => string;
    noGroups: string;
    emptyGroup: string;
    addLink: string;
    editLink: string;
    linkMenu: (title: string) => string;
    openInNewTab: string;
    edit: string;
    rename: string;
    moveTo: string;
    moveLeft: string;
    moveRight: string;
    delete: string;
    linkDeleted: (title: string) => string;
    undo: string;
    undoUnavailable: string;
    address: string;
    addressHint: string;
    addressError: string;
    title: string;
    titleHint: string;
    group: string;
    preview: string;
    icon: string;
    iconModes: Record<IconMode, string>;
    iconAddress: string;
    iconAddressHint: string;
    iconAddressError: string;
    logoQuery: string;
    logoQueryHint: string;
    searchLogo: string;
    searching: string;
    logoNotFound: string;
    logoError: string;
  };
  notes: { empty: string };
  notFound: { title: string; home: string };
}

export const LANGUAGE_NAMES: Record<Language, string> = { ru: 'Русский', en: 'English' };

/** Пропущенный перевод станет ошибкой типов. */
export const DICTIONARIES: Record<Language, Dictionary> = {
  ru: {
    common: {
      cancel: 'Отмена',
      save: 'Сохранить',
      retry: 'Повторить',
      readError: 'Не удалось загрузить данные. Проверьте сеть и попробуйте ещё раз.',
      loading: 'Загрузка',
      name: 'Название',
      nameRequired: 'Введите название.',
      notifications: 'Уведомления',
    },
    writeError: 'Сервер не принял изменение, прежнее значение восстановлено.',
    navigation: 'Разделы',
    settings: {
      title: 'Настройки',
      description: 'Внешний вид, язык и аккаунт.',
      close: 'Закрыть',
      theme: 'Тема',
      mode: 'Режим',
      language: 'Язык',
    },
    account: {
      title: 'Аккаунт',
      description: 'Без входа настройки хранятся только в этом браузере.',
      signIn: 'Войти',
      signInWithGoogle: 'Войти через Google',
      signOut: 'Выйти',
      hideError: 'Скрыть',
      errors: {
        load: 'Не удалось загрузить вход в аккаунт. Проверьте сеть и перезагрузите страницу.',
        signIn: 'Не удалось войти. Проверьте сеть и разрешение на всплывающие окна.',
        signOut: 'Не удалось выйти. Попробуйте ещё раз.',
        sync: 'Настройки не сохранились в профиле. Перезагрузите страницу.',
      },
    },
    vault: {
      title: 'Секреты',
      status: {
        none: 'Хранилище секретов ещё не создано.',
        locked: 'Хранилище закрыто.',
        unlocked: 'Хранилище открыто. Закроется через 5 минут бездействия.',
      },
      create: 'Создать хранилище',
      unlock: 'Открыть хранилище',
      lock: 'Закрыть хранилище',
      changePassword: 'Сменить мастер-пароль',
      account: 'Аккаунт',
      password: 'Мастер-пароль',
      currentPassword: 'Текущий мастер-пароль',
      newPassword: 'Новый мастер-пароль',
      repeatPassword: 'Повторите пароль',
      recoveryCode: 'Код восстановления',
      forgotPassword: 'Забыли пароль?',
      createDescription:
        'Мастер-пароль открывает все секретные блоки. Он не отправляется на сервер, сбросить его нельзя.',
      unlockDescription: 'Введите мастер-пароль, чтобы увидеть секретные блоки.',
      recoverDescription: 'Введите код восстановления и задайте новый мастер-пароль.',
      changeDescription: 'Секреты и код восстановления останутся прежними.',
      renewCode: 'Выпустить новый код',
      renewDescription:
        'Прежний код восстановления перестанет действовать. Секреты и мастер-пароль останутся прежними.',
      passwordHint: 'Не короче 12 символов',
      codeTitle: 'Сохраните код восстановления',
      codeDescription:
        'Код показывается один раз. Без него и без мастер-пароля секреты не восстановить. Храните его отдельно от пароля.',
      copy: 'Скопировать',
      copied: 'Скопировано',
      codeSaved: 'Я сохранил(а) код',
      done: 'Готово',
      unavailable: 'Не удалось загрузить хранилище. Проверьте сеть и вход в аккаунт.',
      errors: {
        wrongPassword: 'Пароль не подошёл.',
        wrongCode: 'Код не подошёл.',
        mismatch: 'Пароли не совпадают.',
        tooShort: 'Пароль короче 12 символов.',
        unknown: 'Не удалось сохранить. Проверьте сеть и попробуйте ещё раз.',
      },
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
    themes: {
      classic: 'Классика',
      wine: 'Вино',
      yellow: 'Подсолнух',
      radioactive: 'Зелень',
      awesome: 'Малина',
      violet: 'Фиалка',
      sunset: 'Закат',
      mint: 'Мята',
    },
    modes: { system: 'Как в системе', light: 'Светлый', dark: 'Тёмный' },
    starterSet: { groupName: 'Главная', spaceName: 'Личное' },
    tabs: {
      guestTitle: 'Ваша стартовая страница',
      guestText:
        'LaunchTab хранит ваши ссылки по группам и заметки по спейсам. Войдите, чтобы открыть их на любом устройстве.',
      groups: 'Группы ссылок',
      addGroup: 'Новая группа',
      createGroup: 'Создать группу',
      renameGroup: 'Переименовать группу',
      groupMenu: (name) => `Действия с группой «${name}»`,
      deleteGroupTitle: (name) => `Удалить группу «${name}»?`,
      deleteGroupText: (count) =>
        count === 0
          ? 'В группе нет ссылок.'
          : `Вместе с ней будет удалено: ${pluralRu(count, 'ссылка', 'ссылки', 'ссылок')}. Восстановить их нельзя.`,
      noGroups: 'Здесь пока нет групп. Создайте первую, чтобы добавить в неё ссылки.',
      emptyGroup: 'В этой группе пока нет ссылок.',
      addLink: 'Добавить ссылку',
      editLink: 'Изменить ссылку',
      linkMenu: (title) => `Действия со ссылкой «${title}»`,
      openInNewTab: 'Открыть в новой вкладке',
      edit: 'Изменить',
      rename: 'Переименовать',
      moveTo: 'Переместить в…',
      moveLeft: 'Переместить левее',
      moveRight: 'Переместить правее',
      delete: 'Удалить',
      linkDeleted: (title) => `Ссылка «${title}» удалена`,
      undo: 'Отменить',
      undoUnavailable: 'Группа этой ссылки уже удалена, вернуть ссылку некуда.',
      address: 'Адрес',
      addressHint: 'Например, github.com',
      addressError: 'Нужен адрес сайта, например github.com, или заметки, например /notes/abc.',
      title: 'Название',
      titleHint: 'Если оставить пустым, подставится домен.',
      group: 'Группа',
      preview: 'Так будет выглядеть карточка',
      icon: 'Иконка',
      iconModes: { auto: 'Автоматически', logo: 'Логотип', custom: 'Свой адрес' },
      iconAddress: 'Адрес картинки',
      iconAddressHint: 'Картинка останется на том сайте, где лежит. Нужен https.',
      iconAddressError: 'Нужен полный адрес картинки, который начинается с https://.',
      logoQuery: 'Какой логотип найти',
      logoQueryHint: 'По-английски, например github',
      searchLogo: 'Найти',
      searching: 'Ищем…',
      logoNotFound: 'Ничего не нашлось. Попробуйте другое слово по-английски.',
      logoError: 'Поиск сейчас не отвечает. Ссылку можно сохранить и без логотипа.',
    },
    notes: { empty: 'Здесь появятся спейсы и заметки.' },
    notFound: { title: 'Страница не найдена', home: 'На главную' },
  },
  en: {
    common: {
      cancel: 'Cancel',
      save: 'Save',
      retry: 'Try again',
      readError: 'Could not load your data. Check your connection and try again.',
      loading: 'Loading',
      name: 'Name',
      nameRequired: 'Enter a name.',
      notifications: 'Notifications',
    },
    writeError: 'The server rejected the change, the previous value is back.',
    navigation: 'Sections',
    settings: {
      title: 'Settings',
      description: 'Appearance, language and account.',
      close: 'Close',
      theme: 'Theme',
      mode: 'Mode',
      language: 'Language',
    },
    account: {
      title: 'Account',
      description: 'Without an account, settings stay in this browser only.',
      signIn: 'Sign in',
      signInWithGoogle: 'Sign in with Google',
      signOut: 'Sign out',
      hideError: 'Dismiss',
      errors: {
        load: 'Could not load sign-in. Check your connection and reload the page.',
        signIn: 'Could not sign in. Check your connection and allow pop-ups.',
        signOut: 'Could not sign out. Please try again.',
        sync: 'Settings were not saved to your profile. Reload the page.',
      },
    },
    vault: {
      title: 'Secrets',
      status: {
        none: 'The secret vault has not been created yet.',
        locked: 'The vault is locked.',
        unlocked: 'The vault is open. It locks after 5 minutes of inactivity.',
      },
      create: 'Create vault',
      unlock: 'Unlock vault',
      lock: 'Lock vault',
      changePassword: 'Change master password',
      account: 'Account',
      password: 'Master password',
      currentPassword: 'Current master password',
      newPassword: 'New master password',
      repeatPassword: 'Repeat password',
      recoveryCode: 'Recovery code',
      forgotPassword: 'Forgot password?',
      createDescription:
        'The master password opens all secret blocks. It is never sent to the server and cannot be reset.',
      unlockDescription: 'Enter the master password to see secret blocks.',
      recoverDescription: 'Enter the recovery code and choose a new master password.',
      changeDescription: 'Your secrets and recovery code stay the same.',
      renewCode: 'Issue a new code',
      renewDescription: 'The old recovery code will stop working. Your secrets and master password stay the same.',
      passwordHint: 'At least 12 characters',
      codeTitle: 'Save your recovery code',
      codeDescription:
        'The code is shown only once. Without it and the master password, your secrets cannot be recovered. Keep it apart from the password.',
      copy: 'Copy',
      copied: 'Copied',
      codeSaved: 'I have saved the code',
      done: 'Done',
      unavailable: 'Could not load the vault. Check your connection and sign-in.',
      errors: {
        wrongPassword: 'Wrong password.',
        wrongCode: 'Wrong code.',
        mismatch: 'Passwords do not match.',
        tooShort: 'The password is shorter than 12 characters.',
        unknown: 'Could not save. Check your connection and try again.',
      },
    },
    secretBlock: {
      title: 'Title, visible without the password',
      titleHint: 'Only the text is encrypted. Anyone who opens the note can see the title.',
      text: 'Secret text',
      show: 'Show',
      hide: 'Hide',
      copy: 'Copy',
      copied: 'Copied',
      damaged: 'The secret is damaged or encrypted with another key.',
    },
    themes: {
      classic: 'Classic',
      wine: 'Wine',
      yellow: 'Sunflower',
      radioactive: 'Green',
      awesome: 'Raspberry',
      violet: 'Violet',
      sunset: 'Sunset',
      mint: 'Mint',
    },
    modes: { system: 'System', light: 'Light', dark: 'Dark' },
    starterSet: { groupName: 'Home', spaceName: 'Personal' },
    tabs: {
      guestTitle: 'Your start page',
      guestText: 'LaunchTab keeps your links in groups and your notes in spaces. Sign in to open them on any device.',
      groups: 'Link groups',
      addGroup: 'New group',
      createGroup: 'Create group',
      renameGroup: 'Rename group',
      groupMenu: (name) => `Actions for group “${name}”`,
      deleteGroupTitle: (name) => `Delete group “${name}”?`,
      deleteGroupText: (count) =>
        count === 0
          ? 'The group has no links.'
          : `${count === 1 ? '1 link' : `${count} links`} will be deleted with it. This cannot be undone.`,
      noGroups: 'There are no groups yet. Create the first one to add links to it.',
      emptyGroup: 'This group has no links yet.',
      addLink: 'Add link',
      editLink: 'Edit link',
      linkMenu: (title) => `Actions for link “${title}”`,
      openInNewTab: 'Open in new tab',
      edit: 'Edit',
      rename: 'Rename',
      moveTo: 'Move to…',
      moveLeft: 'Move left',
      moveRight: 'Move right',
      delete: 'Delete',
      linkDeleted: (title) => `Link “${title}” deleted`,
      undo: 'Undo',
      undoUnavailable: 'The group of this link has been deleted, so the link cannot be restored.',
      address: 'Address',
      addressHint: 'For example, github.com',
      addressError: 'Enter a site address such as github.com, or a note address such as /notes/abc.',
      title: 'Title',
      titleHint: 'Leave it empty to use the domain.',
      group: 'Group',
      preview: 'This is how the card will look',
      icon: 'Icon',
      iconModes: { auto: 'Automatic', logo: 'Logo', custom: 'Custom' },
      iconAddress: 'Image address',
      iconAddressHint: 'The image stays on its own site. It has to use https.',
      iconAddressError: 'Enter a full image address that starts with https://.',
      logoQuery: 'Logo to look for',
      logoQueryHint: 'For example, github',
      searchLogo: 'Search',
      searching: 'Searching…',
      logoNotFound: 'Nothing found. Try another word.',
      logoError: 'Search is not responding. You can save the link without a logo.',
    },
    notes: { empty: 'Your spaces and notes will appear here.' },
    notFound: { title: 'Page not found', home: 'Go home' },
  },
};

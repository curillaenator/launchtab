import type { ThemeId } from '@launchtab/ui/themes';
import type { AccountError } from '@/account/store';
import type { BackgroundId, Language, Mode } from '@/preferences/store';
import type { PublishProblem } from '@/notes/actions';
import type { SaveStatus } from '@/notes/sync/state';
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
  settings: {
    title: string;
    description: string;
    close: string;
    theme: string;
    mode: string;
    language: string;
    background: string;
  };
  account: {
    title: string;
    description: string;
    signIn: string;
    signInWithGoogle: string;
    signOut: string;
    unsavedTitle: string;
    unsavedText: string;
    signOutAnyway: string;
    hideError: string;
    errors: Record<AccountError, string>;
  };
  migration: {
    title: string;
    text: string;
    progress: (done: number, total: number) => string;
    failedTitle: string;
    failedText: string;
    reportTitle: string;
    reportText: string;
    reportClose: string;
    lost: string;
    partial: string;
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
  themes: Record<ThemeId, string>;
  modes: Record<Mode, string>;
  backgrounds: Record<BackgroundId | 'none', string>;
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
  notes: {
    guestTitle: string;
    guestText: string;
    list: string;
    space: string;
    spaceMenu: (name: string) => string;
    newSpace: string;
    createSpace: string;
    renameSpace: string;
    deleteSpaceTitle: (name: string) => string;
    deleteSpaceText: (notes: number, published: number) => string;
    noSpaces: string;
    emptySpace: string;
    newNote: string;
    untitled: string;
    title: string;
    noteMenu: (title: string) => string;
    renameNote: string;
    rename: string;
    moveToSpace: string;
    moveUp: string;
    moveDown: string;
    lock: string;
    unlock: string;
    locked: string;
    published: string;
    delete: string;
    deleteNoteTitle: (title: string) => string;
    deleteNoteText: string;
    deletePublishedText: string;
    needsNetwork: string;
    unavailable: string;
    unavailableText: string;
    back: string;
    hideList: string;
    showList: string;
    saveStatus: Record<SaveStatus, string>;
    notInCache: string;
    hasOtherVersion: string;
    choose: string;
    conflictTitle: (title: string) => string;
    conflictText: (savedAt: string) => string;
    keepMine: string;
    loadOther: string;
    saveCopy: string;
    missingTitle: (title: string) => string;
    missingText: string;
    saveAsNew: string;
    discard: string;
    decideLater: string;
    copyTitle: (title: string) => string;
    copySaved: string;
    publishMenu: string;
    publicationMenu: string;
    publishTitle: string;
    publication: string;
    publishText: string;
    publish: string;
    updatePublication: string;
    unpublish: string;
    copyLink: string;
    linkCopied: string;
    address: string;
    publishedNow: string;
    publicationUpdated: string;
    unpublished: string;
    hasUnpublishedEdits: string;
    publishProblems: Record<PublishProblem, string>;
    publishedOn: (date: string) => string;
  };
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
      background: 'Анимированный фон',
    },
    account: {
      title: 'Аккаунт',
      description: 'Без входа настройки хранятся только в этом браузере.',
      signIn: 'Войти',
      signInWithGoogle: 'Войти через Google',
      signOut: 'Выйти',
      unsavedTitle: 'Есть неотправленные правки',
      unsavedText:
        'Часть правок в заметках ещё не дошла до сервера. Если выйти, они останутся в этом браузере и отправятся, когда вы войдёте снова.',
      signOutAnyway: 'Всё равно выйти',
      hideError: 'Скрыть',
      errors: {
        load: 'Не удалось загрузить вход в аккаунт. Проверьте сеть и перезагрузите страницу.',
        signIn: 'Не удалось войти. Проверьте сеть и разрешение на всплывающие окна.',
        signOut: 'Не удалось выйти. Попробуйте ещё раз.',
        sync: 'Настройки не сохранились в профиле. Перезагрузите страницу.',
      },
    },
    migration: {
      title: 'Переносим ваши данные',
      text: 'LaunchTab обновился. Закладки, заметки и настройки переезжают в новую версию, это нужно один раз.',
      progress: (done, total) => `Заметок готово: ${done} из ${total}`,
      failedTitle: 'Перенос прервался',
      failedText: 'Проверьте сеть и повторите. Ваши данные целы, перенос продолжится с места остановки.',
      reportTitle: 'Не всё удалось перенести',
      reportText: 'Старые данные не удалены. Остальное уже на месте.',
      reportClose: 'Понятно',
      lost: 'не перенеслось',
      partial: 'не полностью',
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
    backgrounds: { none: 'Нет', beach: 'Пляж', clouds: 'Облака' },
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
    notes: {
      guestTitle: 'Ваши заметки',
      guestText:
        'Заметки лежат в спейсах и видны только вам, пока вы сами их не опубликуете. Войдите, чтобы открыть их.',
      list: 'Заметки',
      space: 'Спейс',
      spaceMenu: (name) => `Действия со спейсом «${name}»`,
      newSpace: 'Новый спейс',
      createSpace: 'Создать спейс',
      renameSpace: 'Переименовать спейс',
      deleteSpaceTitle: (name) => `Удалить спейс «${name}»?`,
      deleteSpaceText: (notes, published) => {
        if (notes === 0) return 'В спейсе нет заметок.';
        const links = published > 0 ? ` Опубликовано: ${published}, ссылки на них перестанут работать.` : '';
        return `Вместе с ним будет удалено: ${pluralRu(notes, 'заметка', 'заметки', 'заметок')}.${links} Восстановить их нельзя.`;
      },
      noSpaces: 'Здесь пока нет спейсов. Создайте первый, чтобы добавить в него заметки.',
      emptySpace: 'В этом спейсе пока нет заметок.',
      newNote: 'Новая заметка',
      untitled: 'Без названия',
      title: 'Название заметки',
      noteMenu: (title) => `Действия с заметкой «${title}»`,
      renameNote: 'Переименовать заметку',
      rename: 'Переименовать',
      moveToSpace: 'Переместить в спейс…',
      moveUp: 'Выше',
      moveDown: 'Ниже',
      lock: 'Закрыть от правок',
      unlock: 'Разрешить правки',
      locked: 'Закрыта от правок',
      published: 'Опубликована',
      delete: 'Удалить',
      deleteNoteTitle: (title) => `Удалить заметку «${title}»?`,
      deleteNoteText: 'Восстановить её нельзя.',
      deletePublishedText: 'Заметка опубликована: ссылка на неё перестанет работать. Восстановить заметку нельзя.',
      needsNetwork: 'Для этого действия нужна сеть: без неё известны не все части заметки.',
      unavailable: 'Заметка недоступна',
      unavailableText: 'Возможно, ссылка неверна или заметку больше не публикуют.',
      back: 'К списку заметок',
      hideList: 'Скрыть список',
      showList: 'Показать список',
      saveStatus: {
        saved: 'Сохранено',
        saving: 'Сохраняется…',
        offline: 'Нет сети, правки хранятся в этом браузере',
        failed: 'Не удалось сохранить',
        tooLarge: 'Заметка больше 1 МБ и не сохраняется. Сократите её, правки пока хранятся в этом браузере',
      },
      notInCache: 'На этом устройстве заметка ещё не открывалась, для неё нужна сеть.',
      hasOtherVersion: 'Заметку изменили на другом устройстве',
      choose: 'Выбрать версию',
      conflictTitle: (title) => `У заметки «${title}» две версии`,
      conflictText: (savedAt) =>
        `Пока ваши правки не были отправлены, заметку изменили в другом месте. Другая версия сохранена ${savedAt}.`,
      keepMine: 'Оставить мою',
      loadOther: 'Загрузить другую',
      saveCopy: 'Сохранить мою копией',
      missingTitle: (title) => `Заметку «${title}» удалили`,
      missingText: 'Её удалили в другом месте, а здесь остались неотправленные правки.',
      saveAsNew: 'Сохранить новой заметкой',
      discard: 'Отбросить правки',
      decideLater: 'Решить позже',
      copyTitle: (title) => (title ? `${title} (копия)` : 'Копия'),
      copySaved: 'Ваша версия сохранена отдельной заметкой',
      publishMenu: 'Опубликовать…',
      publicationMenu: 'Публикация…',
      publishTitle: 'Опубликовать заметку',
      publication: 'Заметка опубликована',
      publishText:
        'Прочитать её сможет любой, у кого есть ссылка. Видна копия на момент публикации: новые правки попадут в неё, только когда вы её обновите. Секретные блоки в копию не попадают, а схемы попадают вместе с исходником.',
      publish: 'Опубликовать',
      updatePublication: 'Обновить публикацию',
      unpublish: 'Снять с публикации',
      copyLink: 'Скопировать ссылку',
      linkCopied: 'Ссылка скопирована',
      address: 'Ссылка',
      publishedNow: 'Заметка опубликована',
      publicationUpdated: 'Публикация обновлена',
      unpublished: 'Заметка больше не опубликована',
      hasUnpublishedEdits: 'Есть неопубликованные правки',
      publishProblems: {
        offline: 'Для публикации нужна сеть.',
        unsaved: 'Сначала нужно сохранить правки, а сейчас это не получается. Состояние видно над заметкой.',
        failed: 'Не всё удалось записать. Проверьте сеть и повторите.',
      },
      publishedOn: (date) => `Опубликовано ${date}`,
    },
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
      background: 'Animated background',
    },
    account: {
      title: 'Account',
      description: 'Without an account, settings stay in this browser only.',
      signIn: 'Sign in',
      signInWithGoogle: 'Sign in with Google',
      signOut: 'Sign out',
      unsavedTitle: 'Some edits are not saved yet',
      unsavedText:
        'Some note edits have not reached the server. If you sign out, they stay in this browser and are sent when you sign in again.',
      signOutAnyway: 'Sign out anyway',
      hideError: 'Dismiss',
      errors: {
        load: 'Could not load sign-in. Check your connection and reload the page.',
        signIn: 'Could not sign in. Check your connection and allow pop-ups.',
        signOut: 'Could not sign out. Please try again.',
        sync: 'Settings were not saved to your profile. Reload the page.',
      },
    },
    migration: {
      title: 'Moving your data',
      text: 'LaunchTab has been updated. Your bookmarks, notes and settings are moving to the new version. This happens once.',
      progress: (done, total) => `Notes ready: ${done} of ${total}`,
      failedTitle: 'The move was interrupted',
      failedText:
        'Check your connection and try again. Your data is safe, the move will continue from where it stopped.',
      reportTitle: 'Some items could not be moved',
      reportText: 'Your old data has not been deleted. Everything else is in place.',
      reportClose: 'Got it',
      lost: 'not moved',
      partial: 'partly moved',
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
    backgrounds: { none: 'None', beach: 'Beach', clouds: 'Clouds' },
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
    notes: {
      guestTitle: 'Your notes',
      guestText: 'Notes live in spaces and only you can see them until you publish them. Sign in to open them.',
      list: 'Notes',
      space: 'Space',
      spaceMenu: (name) => `Actions for space “${name}”`,
      newSpace: 'New space',
      createSpace: 'Create space',
      renameSpace: 'Rename space',
      deleteSpaceTitle: (name) => `Delete space “${name}”?`,
      deleteSpaceText: (notes, published) => {
        if (notes === 0) return 'The space has no notes.';
        const links = published > 0 ? ` ${published} of them published, their links will stop working.` : '';
        return `${notes === 1 ? '1 note' : `${notes} notes`} will be deleted with it.${links} This cannot be undone.`;
      },
      noSpaces: 'There are no spaces yet. Create the first one to add notes to it.',
      emptySpace: 'This space has no notes yet.',
      newNote: 'New note',
      untitled: 'Untitled',
      title: 'Note title',
      noteMenu: (title) => `Actions for note “${title}”`,
      renameNote: 'Rename note',
      rename: 'Rename',
      moveToSpace: 'Move to space…',
      moveUp: 'Move up',
      moveDown: 'Move down',
      lock: 'Lock editing',
      unlock: 'Allow editing',
      locked: 'Locked for editing',
      published: 'Published',
      delete: 'Delete',
      deleteNoteTitle: (title) => `Delete note “${title}”?`,
      deleteNoteText: 'This cannot be undone.',
      deletePublishedText: 'The note is published: its link will stop working. This cannot be undone.',
      needsNetwork: 'This action needs a connection: without it some parts of the note are unknown.',
      unavailable: 'Note unavailable',
      unavailableText: 'The link may be wrong, or the note is no longer published.',
      back: 'Back to notes',
      hideList: 'Hide list',
      showList: 'Show list',
      saveStatus: {
        saved: 'Saved',
        saving: 'Saving…',
        offline: 'Offline, edits are kept in this browser',
        failed: 'Could not save',
        tooLarge: 'The note is over 1 MB and is not being saved. Shorten it, edits are kept in this browser for now',
      },
      notInCache: 'This note has not been opened on this device yet, it needs a connection.',
      hasOtherVersion: 'The note was changed on another device',
      choose: 'Choose a version',
      conflictTitle: (title) => `Note “${title}” has two versions`,
      conflictText: (savedAt) =>
        `The note was changed elsewhere before your edits were sent. The other version was saved on ${savedAt}.`,
      keepMine: 'Keep mine',
      loadOther: 'Load the other',
      saveCopy: 'Save mine as a copy',
      missingTitle: (title) => `Note “${title}” was deleted`,
      missingText: 'It was deleted elsewhere, but this browser still has edits that were not sent.',
      saveAsNew: 'Save as a new note',
      discard: 'Discard edits',
      decideLater: 'Decide later',
      copyTitle: (title) => (title ? `${title} (copy)` : 'Copy'),
      copySaved: 'Your version is saved as a separate note',
      publishMenu: 'Publish…',
      publicationMenu: 'Publication…',
      publishTitle: 'Publish note',
      publication: 'The note is published',
      publishText:
        'Anyone with the link can read it. They see a copy made when you publish: new edits get there only when you update it. Secret blocks are left out, diagrams are included with their source.',
      publish: 'Publish',
      updatePublication: 'Update publication',
      unpublish: 'Unpublish',
      copyLink: 'Copy link',
      linkCopied: 'Link copied',
      address: 'Link',
      publishedNow: 'The note is published',
      publicationUpdated: 'The publication is updated',
      unpublished: 'The note is no longer published',
      hasUnpublishedEdits: 'There are unpublished edits',
      publishProblems: {
        offline: 'Publishing needs a connection.',
        unsaved: 'Your edits have to be saved first, and that is not working now. See the status above the note.',
        failed: 'Not everything was written. Check your connection and try again.',
      },
      publishedOn: (date) => `Published on ${date}`,
    },
    notFound: { title: 'Page not found', home: 'Go home' },
  },
};

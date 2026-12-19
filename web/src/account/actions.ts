// Кнопки видны только после загрузки модуля, поэтому окно входа открывается сразу
// и браузер его не блокирует
export const signIn = async () => (await import('./session')).signIn();
export const signOut = async () => (await import('./session')).signOut();

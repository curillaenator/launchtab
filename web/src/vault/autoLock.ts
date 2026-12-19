import { lockVault, useVault } from './store';

export const LOCK_AFTER = 5 * 60 * 1000;

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'focus'] as const;

/** Закрывает хранилище после бездействия. Возвращает функцию отписки. */
export function startAutoLock(): () => void {
  let lastActivity = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const lockIfIdle = () => {
    clearTimeout(timer);
    const rest = lastActivity + LOCK_AFTER - Date.now();
    if (rest <= 0) lockVault();
    else timer = setTimeout(lockIfIdle, rest);
  };

  const onActivity = () => {
    if (!useVault.getState().dataKey) return;
    // Во сне компьютера таймеры стоят: первое же действие после сна должно закрыть хранилище, а не продлить
    if (Date.now() - lastActivity >= LOCK_AFTER) lockVault();
    else lastActivity = Date.now();
  };

  const stopStore = useVault.subscribe(({ dataKey }, previous) => {
    if (dataKey === previous.dataKey) return;
    clearTimeout(timer);
    if (!dataKey) return;
    lastActivity = Date.now();
    lockIfIdle();
  });
  const options = { capture: true, passive: true };
  ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, onActivity, options));
  document.addEventListener('visibilitychange', onActivity);

  return () => {
    stopStore();
    clearTimeout(timer);
    ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, onActivity, options));
    document.removeEventListener('visibilitychange', onActivity);
  };
}

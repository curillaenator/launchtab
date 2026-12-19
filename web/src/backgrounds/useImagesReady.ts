import { useState } from 'react';

/** Слои сцены показываются вместе: ближний не должен появиться раньше дальнего. */
export function useImagesReady(count: number) {
  const [settled, setSettled] = useState(0);
  const onSettled = () => setSettled((value) => value + 1);

  // Недоступная картинка не должна прятать остальные
  return { isReady: settled >= count, imageProps: { onLoad: onSettled, onError: onSettled } };
}

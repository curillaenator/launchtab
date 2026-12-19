interface Item {
  id: string;
}

/**
 * Что показать на экране группы или спейса. Элемент мог остаться без своего места: одно устройство
 * его удалило, другое без сети добавило туда новый элемент. Такие видны в конце первого места.
 */
export function itemsOnScreen<T extends Item>(
  containers: Item[],
  items: T[],
  getContainerId: (item: T) => string,
  containerId: string,
): T[] {
  const own = items.filter((item) => getContainerId(item) === containerId);
  if (containers[0]?.id !== containerId) return own;
  const known = new Set(containers.map((container) => container.id));
  return [...own, ...items.filter((item) => !known.has(getContainerId(item)))];
}

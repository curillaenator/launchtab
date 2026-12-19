import { expect, test } from 'vitest';
import { compareOrder, orderAt } from '../src/order';

const list = (...orders: string[]) => orders.map((order, index) => ({ id: String(index), order }));

test('новый элемент встаёт в начало, середину и конец', () => {
  const items = list('a0', 'a1');
  expect(orderAt([], 0)).toBeTruthy();
  expect(orderAt(items, 0) < 'a0').toBe(true);
  expect(orderAt(items, 1) > 'a0' && orderAt(items, 1) < 'a1').toBe(true);
  expect(orderAt(items, 2) > 'a1').toBe(true);
});

test('одинаковые order не ломают вставку', () => {
  const order = orderAt(list('a0', 'a0', 'a1'), 1);
  expect(order > 'a0' && order < 'a1').toBe(true);
  expect(orderAt(list('a0', 'a0'), 1) > 'a0').toBe(true);
});

test('сортировка идёт по коду символов, при равенстве по id', () => {
  const items = [
    { id: 'b', order: 'a0' },
    { id: 'a', order: 'a0' },
    { id: 'c', order: 'Zz' },
  ];
  expect(items.sort(compareOrder).map((item) => item.id)).toEqual(['c', 'a', 'b']);
});

test('сто вставок в одно место сохраняют порядок', () => {
  const items = list('a0', 'a1');
  for (let step = 0; step < 100; step += 1) items.splice(1, 0, { id: `n${step}`, order: orderAt(items, 1) });
  expect(items.map((item) => item.order)).toEqual(items.map((item) => item.order).toSorted());
  expect(new Set(items.map((item) => item.order)).size).toBe(102);
});

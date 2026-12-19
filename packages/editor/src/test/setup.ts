import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);

// jsdom не рисует страницу: размеров и наблюдателей в нём нет, а редактор и панели их спрашивают
const rect = () => new DOMRect(0, 0, 100, 20);
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// Без размеров панели у блоков считают его ушедшим за край экрана и скрываются
Object.defineProperties(Element.prototype, {
  clientWidth: { get: () => 1024 },
  clientHeight: { get: () => 768 },
});
Element.prototype.getBoundingClientRect = rect;
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView = () => {};
document.elementFromPoint = () => null;
window.scrollBy = () => {};

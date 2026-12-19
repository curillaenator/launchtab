import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from '@/App';

test('SVG подключается как компонент и наследует цвет текста', () => {
  const { container } = render(<App />);

  expect(screen.getByRole('heading', { name: 'LaunchTab' })).toBeInTheDocument();
  expect(container.querySelector('svg.size-6 [stroke="currentColor"]')).toBeInTheDocument();
});

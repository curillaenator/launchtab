// Вместо vite-plugin-svgr/client: плагин не объявляет @types/react в зависимостях,
// и pnpm может подставить ему типы React 18 из legacy/
declare module '*.svg?react' {
  import type { ComponentProps, FunctionComponent } from 'react';

  const ReactComponent: FunctionComponent<ComponentProps<'svg'> & { title?: string; titleId?: string }>;
  export default ReactComponent;
}

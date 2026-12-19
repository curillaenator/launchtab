import type { RouteObject } from 'react-router';
import { AppLayout } from '@/layout/AppLayout';
import { NotesPage } from '@/pages/NotesPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { TabsPage } from '@/pages/TabsPage';

// Условие вычисляется при сборке, поэтому служебной страницы в ней нет
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: 'dev/secret-block',
        lazy: async () => ({ Component: (await import('@/dev/SecretBlockPage')).default }),
        HydrateFallback: () => null,
      },
    ]
  : [];

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppLayout,
    children: [
      { index: true, Component: TabsPage },
      { path: 'notes', Component: NotesPage },
      ...devRoutes,
      { path: '*', Component: NotFoundPage },
    ],
  },
];

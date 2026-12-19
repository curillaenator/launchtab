import type { RouteObject } from 'react-router';
import { AppLayout } from '@/layout/AppLayout';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { NotePage } from '@/notes/NotePage';
import { NotesPage } from '@/notes/NotesPage';
import { TabsPage } from '@/tabs/TabsPage';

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
      { path: 'notes', Component: NotesPage, children: [{ path: ':noteId', Component: NotePage }] },
      ...devRoutes,
      { path: '*', Component: NotFoundPage },
    ],
  },
];

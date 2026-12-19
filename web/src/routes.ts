import type { RouteObject } from 'react-router';
import { AppLayout } from '@/layout/AppLayout';
import { NotesPage } from '@/pages/NotesPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { TabsPage } from '@/pages/TabsPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppLayout,
    children: [
      { index: true, Component: TabsPage },
      { path: 'notes', Component: NotesPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];

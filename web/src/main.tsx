import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { syncPreferences } from '@/preferences/applyPreferences';
import { routes } from '@/routes';
import '@/index.css';

syncPreferences();
// Firebase больше остального приложения, поэтому страница его не ждёт
void import('@/account/session').then((session) => session.startAccount());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={createBrowserRouter(routes)} />
  </StrictMode>,
);

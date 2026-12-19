import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { showAccountError } from '@/account/store';
import { queryClient } from '@/data/queryClient';
import { syncPreferences } from '@/preferences/applyPreferences';
import { routes } from '@/routes';
import { startAutoLock } from '@/vault/autoLock';
import '@/index.css';

syncPreferences();
startAutoLock();
// Firebase больше остального приложения, поэтому страница его не ждёт
import('@/account/session').then(
  (session) => session.startAccount(),
  () => showAccountError('load'),
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createBrowserRouter(routes)} />
    </QueryClientProvider>
  </StrictMode>,
);

import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@/locales/i18n';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      // Auto-update active via Workbox skipWaiting + clientsClaim
    },
    onOfflineReady() {
      // App shell and assets precached for offline vault resilience
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);

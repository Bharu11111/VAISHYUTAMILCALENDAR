import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initUserFirebaseAuthProvider } from './lib/firebase';
import './index.css';

initUserFirebaseAuthProvider();

// Register lightweight offline Service Worker on production web browsers
// (Skipped inside Capacitor native Android WebView, where all assets & offline-pack are already local)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  const isCapacitor = Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  );
  if (!isCapacitor) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

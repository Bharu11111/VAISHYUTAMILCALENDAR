import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initAdminFirebaseAuthProvider } from './lib/firebase';
import './index.css';

initAdminFirebaseAuthProvider();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

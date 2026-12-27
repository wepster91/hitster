import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { api } from './api.js';
import './styles.css';

// De kaartengenerator kan jaartallen op de server wijzigen, dus eerst aanmelden.
api
  .adminStatus()
  .catch(() => null)
  .then((status) => {
    if (status && !status.loggedIn) return window.location.replace('/admin?kaarten');
    return start();
  });

function start() {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

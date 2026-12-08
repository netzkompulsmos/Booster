import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Ignore uncaught runtime errors injected exclusively by third-party browser extensions
window.addEventListener(
  'error',
  (event) => {
    const src = event.filename || '';
    const stack = event.error instanceof Error ? event.error.stack || '' : '';
    const isExtensionError =
      src.startsWith('chrome-extension://') ||
      src.startsWith('moz-extension://') ||
      (stack.includes('chrome-extension://') && !stack.includes(window.location.origin));
    if (isExtensionError) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

createRoot(document.getElementById('root')!).render(<App />);

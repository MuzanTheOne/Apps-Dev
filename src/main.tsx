import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function renderBootFallback() {
  try {
    const rootEl = document.getElementById('root');
    if (!rootEl || rootEl.childElementCount > 0) return;

    const main = document.createElement('main');
    main.className = 'min-h-screen-safe flex items-center justify-center bg-[var(--steady-bg)] text-[var(--steady-text)] px-5 py-10 pt-safe pb-safe';

    const card = document.createElement('div');
    card.className = 'w-full max-w-sm rounded-2xl border border-[var(--steady-border)] bg-[var(--steady-surface)] p-6 text-center space-y-4';

    const heading = document.createElement('h1');
    heading.className = 'font-serif-display text-2xl font-semibold text-[var(--steady-text)]';
    heading.textContent = 'Something unexpected happened';

    const body = document.createElement('p');
    body.className = 'text-sm text-[var(--steady-text-muted)] leading-relaxed';
    body.textContent = 'Your saved data stays on this device. Reloading the page usually clears things up.';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'w-full min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[var(--steady-accent)] text-[var(--steady-accent-fg)] px-4 py-3 text-base font-medium cursor-pointer';
    button.textContent = 'Reload';
    button.addEventListener('click', () => {
      window.location.reload();
    });

    card.appendChild(heading);
    card.appendChild(body);
    card.appendChild(button);
    main.appendChild(card);
    rootEl.appendChild(main);
  } catch {
    // Ignore DOM fallback errors
  }
}

try {
  window.addEventListener('error', (event) => {
    const msg = typeof event?.message === 'string' ? event.message : '';
    if (msg.includes('ResizeObserver loop')) return;
    renderBootFallback();
  });
  window.addEventListener('unhandledrejection', () => {
    renderBootFallback();
  });
} catch {
  // Ignore listener errors
}

try {
  if (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker)
  ) {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Offline registration fallback handled silently
      },
    });
  }
} catch {
  // Offline registration fallback handled silently
}

try {
  const rootEl = document.getElementById('root');
  if (rootEl) {
    createRoot(rootEl).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>
    );
  }
} catch {
  renderBootFallback();
}

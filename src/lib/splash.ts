const SPLASH_ID = 'app-splash';
const FALLBACK_REMOVE_MS = 450;

let dismissed = false;

export function dismissAppSplash() {
  if (dismissed || typeof document === 'undefined') return;
  const el = document.getElementById(SPLASH_ID);
  if (!el) {
    dismissed = true;
    return;
  }

  dismissed = true;

  const remove = () => {
    if (el.isConnected) el.remove();
  };

  // Wait two frames so the initial React route paints cleanly underneath
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.classList.add('is-hiding');
      el.addEventListener('transitionend', remove, { once: true });
      window.setTimeout(remove, FALLBACK_REMOVE_MS);
    });
  });
}

export function resetSplashStateForTests() {
  dismissed = false;
}

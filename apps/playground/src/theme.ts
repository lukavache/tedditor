type Theme = 'light' | 'dark';

const STORAGE_KEY = 'tedditor-theme-v2';
const LIGHT_CHROME = '#faf6f1';
const DARK_CHROME = '#140e09';

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme: Theme, button: HTMLButtonElement | null): void {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? DARK_CHROME : LIGHT_CHROME);

  if (button) {
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    button.setAttribute(
      'aria-label',
      theme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme',
    );
  }
}

/**
 * Applies the saved theme before the editor mounts and wires the header toggle. Light is the
 * default on every first visit; only an explicit choice stored in localStorage turns dark on.
 * The inline script in each page sets the same attribute earlier to avoid a flash of light UI.
 */
export function initTheme(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  const initial = storedTheme() ?? 'light';
  applyTheme(initial, button);

  button?.addEventListener('click', () => {
    const next: Theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, button);

    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private browsing or a blocked storage partition: the theme still applies for this page.
    }
  });
}

type Theme = 'light' | 'dark';

const STORAGE_KEY = 'tadditor-theme';
const LIGHT_CHROME = '#faf6f1';
const DARK_CHROME = '#17100b';

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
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
 * Applies the saved or system theme before the editor mounts and wires the header toggle.
 * The inline script in each page sets the same attribute earlier to avoid a flash of light UI.
 */
export function initTheme(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  const initial = storedTheme() ?? systemTheme();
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

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', (event) => {
    if (!storedTheme()) applyTheme(event.matches ? 'dark' : 'light', button);
  });
}

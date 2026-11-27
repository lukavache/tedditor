/**
 * Vitest 4 installs its own `URL.createObjectURL` in the jsdom environment. The polyfill cannot
 * create URLs from jsdom's Blob implementation, which makes the editor's optimistic preview path
 * throw before it falls back to data URLs. Removing it restores the browser-like situation where
 * `createObjectURL` is unavailable in jsdom; tests that need previews stub it explicitly.
 */
if (typeof URL !== 'undefined') {
  try {
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
  } catch {
    // Fall through to defining the properties below.
  }

  if (typeof URL.createObjectURL === 'function') {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: undefined });
  }
  if (typeof URL.revokeObjectURL === 'function') {
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: undefined });
  }
}

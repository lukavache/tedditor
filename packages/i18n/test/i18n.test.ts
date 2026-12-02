import { describe, expect, it, vi } from 'vitest';
import {
  availableLocales,
  createTranslator,
  en,
  loadLocale,
  localeDirection,
  registerLocale,
  resetLocales,
} from '../src/index';

describe('locale direction', () => {
  it('infers RTL from right-to-left languages and their regional tags', () => {
    expect(localeDirection('ar')).toBe('rtl');
    expect(localeDirection('ar-EG')).toBe('rtl');
    expect(localeDirection('he_IL')).toBe('rtl');
    expect(localeDirection('en')).toBe('ltr');
    expect(localeDirection('de-DE')).toBe('ltr');
    expect(localeDirection('xx')).toBe('ltr');
  });
});

describe('createTranslator', () => {
  it('translates English keys and interpolates placeholders', () => {
    const { t, locale, dir } = createTranslator();

    expect(locale).toBe('en');
    expect(dir).toBe('ltr');
    expect(t('command.bold')).toBe('Bold');
    expect(t('status.words', { count: 12 })).toBe('12 words');
    expect(t('option.customColor', { value: '#abc' })).toBe('Custom #abc');
  });

  it('returns the key when no catalog defines it', () => {
    const { t } = createTranslator();
    expect(t('missing.key')).toBe('missing.key');
  });

  it('merges host overrides over the catalog', () => {
    const { t } = createTranslator({ messages: { 'command.bold': 'Gras' } });
    expect(t('command.bold')).toBe('Gras');
    expect(t('command.italic')).toBe('Italic');
  });

  it('falls back to English for partial community locales', () => {
    resetLocales();
    registerLocale('de', { label: 'Deutsch', messages: { 'command.bold': 'Fett' } });

    const { t, dir } = createTranslator({ locale: 'de' });
    expect(t('command.bold')).toBe('Fett');
    expect(t('command.italic')).toBe('Italic');
    expect(dir).toBe('ltr');
  });

  it('infers the catalog direction but lets hosts force one', () => {
    resetLocales();
    registerLocale('ar', { messages: {}, dir: 'rtl' });
    expect(createTranslator({ locale: 'ar' }).dir).toBe('rtl');
    expect(createTranslator({ locale: 'ar', dir: 'ltr' }).dir).toBe('ltr');
  });

  it('reports whether a key is known', () => {
    const { has } = createTranslator();
    expect(has('command.bold')).toBe(true);
    expect(has('nope')).toBe(false);
    expect(has('nope')).toBe(false);
  });
});

describe('locale registration', () => {
  it('rejects malformed registrations', () => {
    expect(() => registerLocale('', { messages: {} })).toThrow(/non-empty/);
    expect(() => registerLocale('fr', {} as never)).toThrow(/messages/);
  });

  it('loads locales lazily once and caches them', async () => {
    resetLocales();
    const loader = vi.fn(async () => ({
      label: 'Nederlands',
      messages: { 'command.bold': 'Vet' },
    }));

    const [first, second] = await Promise.all([loadLocale('nl', loader), loadLocale('nl', loader)]);

    expect(first).toBe(second);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(availableLocales()).toContain('nl');

    const third = await loadLocale('nl', loader);
    expect(third).toBe(first);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('ships English as the default catalog', () => {
    resetLocales();
    expect(availableLocales()).toEqual(['en']);
    expect(en.messages['editor.ariaLabel']).toBe('Rich text editor');
  });
});

import { describe, expect, it, vi } from 'vitest';
import {
  assertPlugin,
  createPluginRegistry,
  definePlugin,
  type PluginSetupContext,
  type TedditorPlugin,
  withOptions,
} from '../src/plugin';

describe('definePlugin', () => {
  it('returns the plugin object unchanged', () => {
    const plugin = definePlugin({ name: 'example' });
    expect(plugin.name).toBe('example');
  });

  it('validates the plugin shape', () => {
    expect(() => assertPlugin(null)).toThrow(/must be an object/);
    expect(() => assertPlugin({})).toThrow(/non-empty strings/);
    expect(() => assertPlugin({ name: '  ' })).toThrow(/non-empty strings/);
    expect(() => assertPlugin({ name: 'a', options: [] })).toThrow(/options must be an object/);
    expect(() => assertPlugin({ name: 'a', plugins: {} })).toThrow(/array of plugins/);
    expect(() => assertPlugin({ name: 'a', setup: true })).toThrow(/setup must be a function/);
    expect(() => assertPlugin({ name: 'a', commands: [] })).toThrow(/commands must be an object/);
    expect(() => assertPlugin({ name: 'a', commands: { run: 'nope' } })).toThrow(
      /invalid command entry/,
    );
  });
});

describe('withOptions', () => {
  it('merges overrides over defaults without mutating the original', () => {
    const plugin = definePlugin({ name: 'count', options: { words: true, characters: true } });
    const custom = withOptions(plugin, { characters: false });

    expect(custom.options).toEqual({ words: true, characters: false });
    expect(plugin.options).toEqual({ words: true, characters: true });
  });

  it('starts from an empty object when the plugin has no defaults', () => {
    const plugin = definePlugin({ name: 'bare' });
    expect(withOptions(plugin, { value: 2 }).options).toEqual({ value: 2 });
  });
});

describe('plugin lifecycle registry', () => {
  it('collects setups with the merged options in configuration order', () => {
    const first = vi.fn();
    const second = vi.fn();
    const plugin = definePlugin({
      name: 'first',
      options: { size: 1 },
      setup: first,
    });

    const registry = createPluginRegistry([
      plugin,
      definePlugin({ name: 'second', setup: second }),
    ]);

    expect(registry.setups).toEqual([
      { name: 'first', setup: first, options: { size: 1 } },
      { name: 'second', setup: second, options: {} },
    ]);
    expect(registry.list().map((entry) => entry.name)).toEqual(['first', 'second']);
  });

  it('does not register a setup entry when the hook is missing', () => {
    const registry = createPluginRegistry([{ name: 'plain' }]);
    expect(registry.setups).toEqual([]);
  });

  it('exposes the plugin type through setup contexts', () => {
    const plugin: TedditorPlugin<{ label: string }> = {
      name: 'typed',
      options: { label: 'Typed' },
      setup(_context: PluginSetupContext, options) {
        expect(options.label).toBe('Typed');
      },
    };

    const registry = createPluginRegistry([plugin]);
    const [entry] = registry.setups;
    if (!entry) throw new Error('Setup entry missing.');

    entry.setup({ editor: {} as never, root: {} as never, plugin: entry.name }, entry.options);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { TadditorEmitter } from '../src/events';
import { createPluginRegistry, definePlugin } from '../src/plugin';

interface Events {
  ready: undefined;
  change: { html: string };
}

describe('TadditorEmitter', () => {
  it('delivers payloads and supports unsubscribe', () => {
    const emitter = new TadditorEmitter<Events>();
    const change = vi.fn();
    const unsubscribe = emitter.on('change', change);

    emitter.emit('change', { html: '<p>One</p>' });
    unsubscribe();
    emitter.emit('change', { html: '<p>Two</p>' });

    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith({ html: '<p>One</p>' });
    expect(emitter.listenerCount('change')).toBe(0);
  });

  it('supports once and void payloads', () => {
    const emitter = new TadditorEmitter<Events>();
    const ready = vi.fn();

    emitter.once('ready', ready);
    emitter.emit('ready');
    emitter.emit('ready');

    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('clears every listener', () => {
    const emitter = new TadditorEmitter<Events>();

    emitter.on('ready', vi.fn());
    emitter.on('change', vi.fn());
    emitter.clear();

    expect(emitter.listenerCount('ready')).toBe(0);
    expect(emitter.listenerCount('change')).toBe(0);
  });
});

describe('plugin registry', () => {
  it('merges ProseMirror plugins and commands', () => {
    const command = () => true;
    const plugin = definePlugin({
      name: 'example',
      commands: { exampleCommand: command },
    });

    const registry = createPluginRegistry([plugin]);

    expect(registry.names()).toEqual(['example']);
    expect(registry.has('exampleCommand')).toBe(true);
    expect(registry.command('exampleCommand')).toBe(command);
    expect(registry.command('missing')).toBeUndefined();
  });

  it('rejects duplicate plugin and command names', () => {
    expect(() => createPluginRegistry([{ name: 'a' }, { name: 'a' }])).toThrow(
      /registered more than once/,
    );
    expect(() =>
      createPluginRegistry([
        { name: 'a', commands: { run: () => true } },
        { name: 'b', commands: { run: () => true } },
      ]),
    ).toThrow(/command "run" was registered/);
  });
});

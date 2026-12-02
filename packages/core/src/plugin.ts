import type { Command, Plugin } from 'prosemirror-state';

/** A named command contributed by a plugin. */
export type TedditorCommand = Command;

/** Cleanup returned by a plugin's `setup()` hook. */
export type PluginCleanup = () => void;

/**
 * Editor surface exposed to plugins during `setup()`. `@tedditor/dom` widens this with the full
 * `TedditorEditor`, so plugin authors can use the typed API without importing ProseMirror types.
 */
export interface PluginEditorApi {
  getHTML(): string;
  getJSON(): Record<string, unknown>;
  setContent(html: string): void;
  insertContent(html: string): boolean;
  runCommand(name: string): boolean;
  focus(): void;
  announce(message: string): void;
}

export interface PluginSetupContext<Editor = PluginEditorApi> {
  /** The editor instance that owns the plugin. */
  editor: Editor;
  /** The editor root element, useful for dialogs and overlays. */
  root: HTMLElement;
  /** The registered plugin name, handy in diagnostics. */
  plugin: string;
}

/**
 * Plugin contract. Plugins contribute ProseMirror plugins, named commands and an optional setup
 * hook. The DOM layer extends this with toolbar, status-bar and slot contributions.
 *
 * Plugins are registered by the editor, validated up front, and set up once after the view exists.
 * Schema extension is intentionally not part of the alpha contract; the base schema already covers
 * the CMS feature set.
 */
export interface TedditorPlugin<Options = Record<string, unknown>, Editor = PluginEditorApi> {
  /** Stable, unique identifier used in error messages and plugin listings. */
  name: string;
  /** Default options. `withOptions()` merges host overrides on top of these. */
  options?: Options;
  /** Extra ProseMirror plugins appended to the base plugin stack. */
  plugins?: Plugin[];
  /** Named commands callable through `editor.runCommand(name)`. */
  commands?: Record<string, TedditorCommand>;
  /**
   * Called once after the editor view is created. Return a cleanup function to release listeners,
   * timers or DOM nodes when the editor is destroyed.
   */
  setup?(context: PluginSetupContext<Editor>, options: Options): void | PluginCleanup;
}

/** Declares a plugin and validates its shape early, preserving the exact plugin type. */
export function definePlugin<P extends { name: string }>(plugin: P): P {
  assertPlugin(plugin);
  return plugin;
}

/**
 * Returns a copy of a plugin with host options merged over its defaults. Setup receives the merged
 * object.
 */
export function withOptions<P extends { options?: unknown }>(
  plugin: P,
  overrides: Partial<NonNullable<P['options']>>,
): P {
  const current = (plugin.options ?? {}) as Record<string, unknown>;
  const next = { ...current, ...(overrides as Record<string, unknown>) };

  return { ...plugin, options: next } as P;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function assertPlugin(plugin: unknown): asserts plugin is TedditorPlugin {
  if (!isPlainObject(plugin)) {
    throw new TypeError('Tedditor: a plugin must be an object with a `name`.');
  }

  const candidate = plugin;

  if (!isNonEmptyString(candidate.name)) {
    throw new TypeError('Tedditor: plugin names must be non-empty strings.');
  }

  if (candidate.options !== undefined && !isPlainObject(candidate.options)) {
    throw new TypeError(`Tedditor: plugin "${candidate.name}" options must be an object.`);
  }

  if (candidate.plugins !== undefined && !Array.isArray(candidate.plugins)) {
    throw new TypeError(`Tedditor: plugin "${candidate.name}" must use an array of plugins.`);
  }

  if (candidate.setup !== undefined && typeof candidate.setup !== 'function') {
    throw new TypeError(`Tedditor: plugin "${candidate.name}" setup must be a function.`);
  }

  if (candidate.commands !== undefined) {
    if (!isPlainObject(candidate.commands)) {
      throw new TypeError(`Tedditor: plugin "${candidate.name}" commands must be an object.`);
    }

    for (const [name, command] of Object.entries(candidate.commands)) {
      if (!isNonEmptyString(name) || typeof command !== 'function') {
        throw new TypeError(
          `Tedditor: plugin "${candidate.name}" has an invalid command entry "${name}".`,
        );
      }
    }
  }
}

/**
 * Registers plugin commands and rejects duplicate names, which would otherwise make
 * `runCommand(name)` ambiguous.
 */
export function createPluginRegistry(plugins: readonly TedditorPlugin[]) {
  const names = new Set<string>();
  const commands = new Map<string, TedditorCommand>();
  const prosemirrorPlugins: Plugin[] = [];
  const setups: Array<{
    name: string;
    setup: NonNullable<TedditorPlugin['setup']>;
    options: Record<string, unknown>;
  }> = [];

  for (const plugin of plugins) {
    assertPlugin(plugin);

    if (names.has(plugin.name)) {
      throw new TypeError(`Tedditor: plugin "${plugin.name}" was registered more than once.`);
    }
    names.add(plugin.name);

    for (const [name, command] of Object.entries(plugin.commands ?? {})) {
      if (commands.has(name)) {
        throw new TypeError(`Tedditor: command "${name}" was registered by more than one plugin.`);
      }
      commands.set(name, command);
    }

    prosemirrorPlugins.push(...(plugin.plugins ?? []));

    if (plugin.setup) {
      setups.push({ name: plugin.name, setup: plugin.setup, options: plugin.options ?? {} });
    }
  }

  return {
    plugins: prosemirrorPlugins,
    setups,
    command(name: string): TedditorCommand | undefined {
      return commands.get(name);
    },
    has(name: string): boolean {
      return commands.has(name);
    },
    names(): string[] {
      return [...names];
    },
    /** Registered plugins in configuration order. */
    list(): TedditorPlugin[] {
      return [...plugins];
    },
  };
}

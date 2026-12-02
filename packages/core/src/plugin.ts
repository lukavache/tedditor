import type { Command, Plugin } from 'prosemirror-state';

/** A named command contributed by a plugin. */
export type TedditorCommand = Command;

/**
 * Minimal plugin contract for the core package. DOM plugins extend this with toolbar items.
 *
 * Plugins are registered by the editor, validated up front, and contribute ProseMirror plugins and
 * named commands. Schema extension is intentionally not part of the alpha contract; the base
 * schema already covers the CMS feature set.
 */
export interface TedditorPlugin {
  /** Stable, unique identifier used in error messages and plugin listings. */
  name: string;
  /** Extra ProseMirror plugins appended to the base plugin stack. */
  plugins?: Plugin[];
  /** Named commands callable through `editor.runCommand(name)`. */
  commands?: Record<string, TedditorCommand>;
}

/** Declares a plugin and validates its shape early. */
export function definePlugin(plugin: TedditorPlugin): TedditorPlugin {
  assertPlugin(plugin);
  return plugin;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function assertPlugin(plugin: unknown): asserts plugin is TedditorPlugin {
  if (!plugin || typeof plugin !== 'object') {
    throw new TypeError('Tedditor: a plugin must be an object with a `name`.');
  }

  const candidate = plugin as Record<string, unknown>;

  if (!isNonEmptyString(candidate.name)) {
    throw new TypeError('Tedditor: plugin names must be non-empty strings.');
  }

  if (candidate.plugins !== undefined && !Array.isArray(candidate.plugins)) {
    throw new TypeError(`Tedditor: plugin "${candidate.name}" must use an array of plugins.`);
  }

  if (candidate.commands !== undefined) {
    if (!candidate.commands || typeof candidate.commands !== 'object') {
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
  }

  return {
    plugins: prosemirrorPlugins,
    command(name: string): TedditorCommand | undefined {
      return commands.get(name);
    },
    has(name: string): boolean {
      return commands.has(name);
    },
    names(): string[] {
      return [...names];
    },
  };
}

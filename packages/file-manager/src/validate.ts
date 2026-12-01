import { FileManagerError } from './errors';
import type { FileManagerAdapter } from './types';

const METHODS = ['browse', 'upload', 'list', 'remove', 'resolveUrl', 'getMetadata'] as const;

/**
 * Checks a value at a package boundary so host mistakes fail with a useful message instead of a
 * `TypeError` midway through an upload.
 */
export function assertFileManagerAdapter(value: unknown): asserts value is FileManagerAdapter {
  if (!value || typeof value !== 'object') {
    throw new FileManagerError(
      'invalid-adapter',
      'Tedditor: fileManager must be an object implementing at least one adapter method.',
    );
  }

  const adapter = value as Record<string, unknown>;
  const implemented = METHODS.filter((method) => adapter[method] !== undefined);

  if (implemented.length === 0) {
    throw new FileManagerError(
      'invalid-adapter',
      'Tedditor: fileManager needs at least one of upload(), browse() or list().',
    );
  }

  for (const method of implemented) {
    if (typeof adapter[method] !== 'function') {
      throw new FileManagerError(
        'invalid-adapter',
        `Tedditor: fileManager.${method} must be a function.`,
      );
    }
  }
}

/** Returns the adapter after validation, so it can be used inline in config objects. */
export function defineFileManagerAdapter<T extends FileManagerAdapter>(adapter: T): T {
  assertFileManagerAdapter(adapter);
  return adapter;
}

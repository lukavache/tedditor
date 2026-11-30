import { defineTadditorElement } from '@tadditor/dom';

export * from './index';

// Register the default tag so a CDN page can use <tadditor-editor> immediately.
defineTadditorElement();

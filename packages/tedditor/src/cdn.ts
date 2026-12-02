import { defineTedditorElement } from '@tedditor/dom';

export * from './index';

// Register the default tag so a CDN page can use <tedditor-editor> immediately.
defineTedditorElement();

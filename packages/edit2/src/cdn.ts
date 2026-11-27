import { defineEdit2Element } from '@edit2/dom';

export * from './index';

// Register the default tag so a CDN page can use <edit2-editor> immediately.
defineEdit2Element();

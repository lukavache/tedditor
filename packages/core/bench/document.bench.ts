import { bench, describe } from 'vitest';
import { parseHtml, serializeHtml } from '../src/document';
import { sanitizeHtml } from '../src/sanitize';

function repeatToSize(block: string, targetBytes: number): string {
  const count = Math.max(1, Math.ceil(targetBytes / block.length));
  return block.repeat(count);
}

const PARAGRAPH =
  '<p>Editors should stay responsive while authors paste and edit long documents. ' +
  '<strong>Bold</strong>, <em>italic</em> and <a href="https://example.com">links</a> are common. ' +
  'Tables, images and lists add weight.</p>';

const ONE_MEGABYTE = repeatToSize(PARAGRAPH, 1024 * 1024);
const FIVE_THOUSAND_BLOCKS = '<p>A short paragraph for the block benchmark.</p>'.repeat(5000);
const HUNDRED_TABLES =
  '<table><tbody><tr><th><p>Name</p></th><th><p>Status</p></th></tr><tr><td><p>Ada</p></td><td><p>Active</p></td></tr></tbody></table>'.repeat(
    100,
  );

const oneMegabyteDoc = parseHtml(ONE_MEGABYTE);
const hundredTablesDoc = parseHtml(HUNDRED_TABLES);

describe('document pipeline', () => {
  bench('sanitize 1 MB document', () => {
    sanitizeHtml(ONE_MEGABYTE);
  });

  bench('parse 1 MB document', () => {
    parseHtml(ONE_MEGABYTE);
  });

  bench('serialize 1 MB document', () => {
    serializeHtml(oneMegabyteDoc);
  });

  bench('parse 5,000 blocks', () => {
    parseHtml(FIVE_THOUSAND_BLOCKS);
  });

  bench('parse 100 tables', () => {
    parseHtml(HUNDRED_TABLES);
  });

  bench('serialize 100 tables', () => {
    serializeHtml(hundredTablesDoc);
  });
});

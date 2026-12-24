import { COLOR_ATTR, HIGHLIGHT_ATTR, normalizeTextColor, parseHtml, schema } from '@tedditor/core';
import { DOMSerializer } from 'prosemirror-model';
import { updateColumnsOnResize } from 'prosemirror-tables';
import { applyTableHeight, DEFAULT_TABLE_COLUMN_WIDTH } from './table-view';

/** Renders stored Tedditor HTML for display with `tedditor/style.css`, without mounting an editor. */
export function renderHtml(html: string): string {
  const source = parseHtml(html);
  const base = DOMSerializer.fromSchema(schema);
  const serializer = new DOMSerializer(
    {
      ...base.nodes,
      table(node) {
        const { dom, contentDOM } = DOMSerializer.renderSpec(document, base.nodes.table(node));
        const table = dom as HTMLTableElement;
        const columns = document.createElement('colgroup');
        table.insertBefore(columns, contentDOM ?? null);
        updateColumnsOnResize(node, columns, table, DEFAULT_TABLE_COLUMN_WIDTH);
        applyTableHeight(table, node);

        const wrapper = document.createElement('div');
        wrapper.className = 'td-rendered-table';
        wrapper.append(table);
        return { dom: wrapper, contentDOM };
      },
    },
    base.marks,
  );

  const article = document.createElement('div');
  article.className = 'td-rendered';
  article.append(serializer.serializeFragment(source.content));

  // Styles come only from validated schema values. Input inline styles have already been stripped.
  for (const span of article.querySelectorAll<HTMLElement>(
    `span[${COLOR_ATTR}], span[${HIGHLIGHT_ATTR}]`,
  )) {
    const color = normalizeTextColor(span.getAttribute(COLOR_ATTR));
    const highlight = normalizeTextColor(span.getAttribute(HIGHLIGHT_ATTR));
    if (color?.startsWith('#')) span.style.color = color;
    if (highlight?.startsWith('#')) span.style.backgroundColor = highlight;
  }
  return article.outerHTML;
}

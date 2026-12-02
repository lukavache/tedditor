import { baseKeymap } from 'prosemirror-commands';
import { history } from 'prosemirror-history';
import {
  ellipsis,
  emDash,
  InputRule,
  inputRules,
  smartQuotes,
  textblockTypeInputRule,
  wrappingInputRule,
} from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import type { MarkType } from 'prosemirror-model';
import type { Command, Plugin } from 'prosemirror-state';
import { columnResizing, goToNextCell, tableEditing } from 'prosemirror-tables';
import {
  insertHardBreak,
  liftListItemCommand,
  redoCommand,
  setHeading,
  sinkListItemCommand,
  splitListItemCommand,
  toggleBlockquote,
  toggleBold,
  toggleBulletList,
  toggleItalic,
  toggleOrderedList,
  toggleSubscript,
  toggleSuperscript,
  toggleUnderline,
  undoCommand,
} from './commands';
import { isSafeUrl, schema } from './schema';

/**
 * Applies a mark to text wrapped in a trigger, e.g. `**bold**` or `` `code` ``.
 * `prosemirror-inputrules` does not ship this helper, so we keep a local copy.
 */
function markInputRule(regexp: RegExp, markType: MarkType): InputRule {
  return new InputRule(regexp, (state, match, start, end) => {
    const { tr } = state;
    const captured = match[1];

    if (captured) {
      const textStart = start + match[0].indexOf(captured);
      const textEnd = textStart + captured.length;

      if (textEnd < end) tr.delete(textEnd, end);
      if (textStart > start) tr.delete(start, textStart);

      tr.addMark(start, start + captured.length, markType.create());
    }

    tr.removeStoredMark(markType);
    return tr;
  });
}

const AUTOLINK_PATTERN =
  /(?:^|\s)((?:https?:\/\/|www\.)[^\s<>"']+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)\s$/;

/**
 * Turns a URL or email followed by a space into a link. The trailing space stays outside the
 * mark, and code blocks are ignored because marks are not allowed there.
 */
function autolinkInputRule(): InputRule {
  return new InputRule(AUTOLINK_PATTERN, (state, match, _start, end) => {
    const text = match[1];
    const link = schema.marks.link;
    if (!text || !link) return null;
    if (state.selection.$from.parent.type.spec.code) return null;

    const from = end - text.length;
    const href = text.includes('@') && !text.includes('://') ? `mailto:${text}` : text;
    const normalized = href.startsWith('www.') ? `https://${href}` : href;
    if (!isSafeUrl(normalized)) return null;

    const tr = state.tr.addMark(from, from + text.length, link.create({ href: normalized }));
    tr.removeStoredMark(link);
    return tr;
  });
}

function buildInputRules() {
  const rules = [
    textblockTypeInputRule(/^(#{1,6})\s$/, schema.nodes.heading!, (match) => ({
      level: match[1]?.length ?? 1,
    })),
    wrappingInputRule(/^\s*>\s$/, schema.nodes.blockquote!),
    wrappingInputRule(/^\s*([-+*])\s$/, schema.nodes.bullet_list!),
    wrappingInputRule(
      /^(\d+)\.\s$/,
      schema.nodes.ordered_list!,
      (match) => ({ order: Number(match[1]) }),
      (match, node) => node.childCount + Number(node.attrs.order) === Number(match[1]),
    ),
    textblockTypeInputRule(/^```$/, schema.nodes.code_block!),
    markInputRule(/(?:\*\*|__)([^*_]+)(?:\*\*|__)$/, schema.marks.strong!),
    markInputRule(/(?:\*|_)([^*_]+)(?:\*|_)$/, schema.marks.em!),
    markInputRule(/(?:`)([^`]+)(?:`)$/, schema.marks.code!),
    autolinkInputRule(),
    ...smartQuotes,
    ellipsis,
    emDash,
  ];

  return inputRules({ rules });
}

function buildKeymap() {
  return keymap({
    'Mod-b': toggleBold,
    'Mod-i': toggleItalic,
    'Mod-u': toggleUnderline,
    'Mod-z': undoCommand,
    'Shift-Mod-z': redoCommand,
    'Mod-y': redoCommand,
    'Mod-Alt-1': setHeading(1),
    'Mod-Alt-2': setHeading(2),
    'Mod-Alt-3': setHeading(3),
    'Mod-Shift-8': toggleBulletList,
    'Mod-Shift-7': toggleOrderedList,
    'Mod-Shift-9': toggleBlockquote,
    'Mod-Shift-.': toggleSuperscript,
    'Mod-Shift-,': toggleSubscript,
    'Shift-Enter': insertHardBreak,
    Enter: splitListItemCommand,
    Tab: sinkListItemCommand,
    'Shift-Tab': liftListItemCommand,
  });
}

function buildTableKeymap() {
  return keymap({
    Tab: goToNextCell(1),
    'Shift-Tab': goToNextCell(-1),
  });
}

export function buildPlugins(): Plugin[] {
  return [
    history(),
    buildInputRules(),
    buildKeymap(),
    buildTableKeymap(),
    keymap(baseKeymap),
    tableEditing(),
    columnResizing(),
  ];
}

/**
 * Builds a keymap plugin from host overrides. It should be placed before `buildPlugins()` so a
 * custom binding wins over the built-in one for the same key.
 */
export function createShortcutPlugin(shortcuts: Record<string, Command>): Plugin {
  return keymap(shortcuts);
}

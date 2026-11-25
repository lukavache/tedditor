import type { Command, EditorState } from 'prosemirror-state';

export function applyCommand(state: EditorState, command: Command) {
  let next = state;
  let changed = false;

  changed = command(state, (tr) => {
    next = state.apply(tr);
  });

  return { changed, state: next };
}

import type { Diagnostic as CmDiagnostic } from '@codemirror/lint';
import type { Diagnostic, Position, Range } from 'vscode-languageserver-types';

/** Converts a language-server range into absolute document offsets. */
export function offsetAt(text: string, line: number, character: number): number {
  let offset = 0;

  for (let current = 0; current < line; current += 1) {
    const nextBreak = text.indexOf('\n', offset);
    if (nextBreak === -1) return text.length;
    offset = nextBreak + 1;
  }

  return Math.min(offset + character, text.length);
}

export function offsetAtPosition(text: string, position: Position): number {
  return offsetAt(text, position.line, position.character);
}

export function rangeToOffsets(text: string, range: Range): { from: number; to: number } {
  return {
    from: offsetAtPosition(text, range.start),
    to: offsetAtPosition(text, range.end),
  };
}

export function severityFromDiagnostic(diagnostic: Diagnostic): CmDiagnostic['severity'] {
  switch (diagnostic.severity) {
    case 1:
      return 'error';
    case 2:
      return 'warning';
    case 3:
      return 'info';
    default:
      return 'hint';
  }
}

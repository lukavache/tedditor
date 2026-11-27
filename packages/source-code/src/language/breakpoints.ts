export type BreakpointName = 'sm' | 'md' | 'lg' | 'xl';
export type BreakpointMap = Record<BreakpointName, number>;

export const DEFAULT_BREAKPOINTS: BreakpointMap = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

export function resolveBreakpoints(
  breakpoints?: Partial<Record<BreakpointName, number>>,
): BreakpointMap {
  const resolved = { ...DEFAULT_BREAKPOINTS };

  for (const name of Object.keys(DEFAULT_BREAKPOINTS) as BreakpointName[]) {
    const value = breakpoints?.[name];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      resolved[name] = Math.round(value);
    }
  }

  return resolved;
}

/** CSS written by the "insert breakpoint" command. */
export function breakpointBlock(width: number): string {
  return `@media (min-width: ${width}px) {\n  \n}`;
}

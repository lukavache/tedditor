export interface ChangePayload {
  html: string;
  json: Record<string, unknown>;
}

export interface TadditorError extends Error {
  code?: string;
  cause?: unknown;
}

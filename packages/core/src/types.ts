export interface ChangePayload {
  html: string;
  json: Record<string, unknown>;
}

export interface TedditorError extends Error {
  code?: string;
  cause?: unknown;
}

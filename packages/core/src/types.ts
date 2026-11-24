export interface ChangePayload {
  html: string;
  json: Record<string, unknown>;
}

export interface Edit2Error extends Error {
  code?: string;
  cause?: unknown;
}

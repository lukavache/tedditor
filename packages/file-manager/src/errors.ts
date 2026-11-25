export type FileManagerErrorCode =
  | 'invalid-adapter'
  | 'upload-aborted'
  | 'upload-failed'
  | 'upload-timeout'
  | 'invalid-response'
  | 'unsafe-url';

/** Errors raised by the file-manager layer, with a stable `code` for host apps. */
export class FileManagerError extends Error {
  readonly code: FileManagerErrorCode;

  constructor(code: FileManagerErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'FileManagerError';
    this.code = code;

    if (cause !== undefined) this.cause = cause;
  }
}

/** A file that the host storage knows how to serve. */
export interface FileItem {
  id: string;
  name: string;
  url: string;
  mime: string;
  size?: number;
  width?: number;
  height?: number;
  alt?: string;
  /** Responsive candidates, copied to the inserted `<img>` when provided. */
  srcset?: string;
  /** Layout hint paired with `srcset`, copied to the inserted `<img>` when provided. */
  sizes?: string;
  metadata?: Record<string, unknown>;
}

/** Named URL variants such as thumbnails or transforms. Adapters may accept custom strings. */
export type UrlVariant = 'original' | 'thumbnail' | 'small' | 'medium' | 'large' | (string & {});

export interface FileMetadata {
  width?: number;
  height?: number;
  size?: number;
  mime?: string;
  [key: string]: unknown;
}

export type FileKind = 'image' | 'file';

export interface BrowseContext {
  kind?: FileKind;
  accept?: string;
  multiple?: boolean;
}

export interface UploadProgress {
  loaded: number;
  total: number | null;
  /** `null` when the browser does not expose the total size. */
  percent: number | null;
}

export interface UploadContext {
  signal?: AbortSignal;
  onProgress?: (progress: UploadProgress) => void;
  metadata?: Record<string, unknown>;
}

export interface ListQuery {
  query?: string;
  kind?: FileKind;
  cursor?: string;
  limit?: number;
}

/** A page of files. Adapters may return a bare array when they do not paginate. */
export type FileListResult = FileItem[] | { items: FileItem[]; nextCursor?: string | null };

/**
 * The integration point between Tedditor and a host's storage.
 *
 * Only `upload`, `browse` or `list` is required. `browse` lets the host open its own media modal
 * and resolve with a selection; the built-in browser is optional.
 */
export interface FileManagerAdapter {
  browse?(context: BrowseContext): Promise<FileItem | FileItem[] | null>;
  upload?(file: File, context: UploadContext): Promise<FileItem>;
  list?(query: ListQuery): Promise<FileListResult>;
  remove?(item: FileItem): Promise<void>;
  resolveUrl?(item: FileItem, variant?: UrlVariant): string;
  getMetadata?(item: FileItem): Promise<FileMetadata>;
}

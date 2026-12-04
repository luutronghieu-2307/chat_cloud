export interface DriveUploadResult {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export type DriveProgressCallback = (percent: number) => void;

export interface DriveUploadOptions {
  signal?: AbortSignal;
  chunkSize?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  enableResume?: boolean;
}

export interface DriveResumableSession {
  fingerprint: string;
  fileName: string;
  fileSize: number;
  lastModified: number;
  mimeType: string;
  uploadUrl: string;
  uploadedBytes: number;
  updatedAt: number;
}

export type DriveChunkResult =
  | { done: true; fileId: string }
  | { done: false; nextOffset: number };

export interface DriveStorageQuota {
  limit: number | null;
  usage: number;
  remaining: number | null;
  usagePercent: number | null;
}

export interface UseDriveQuotaResult {
  quota: DriveStorageQuota | null;
  loading: boolean;
  error: string | null;
  refreshQuota: () => Promise<void>;
}

export interface UseDriveMediaResult {
  blobUrl: string | null;
  loading: boolean;
  error: string | null;
}

export interface DriveMediaState {
  fileId: string;
  blobUrl: string | null;
  error: string | null;
}

export class DriveHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveHttpError';
    this.status = status;
  }
}

export class DriveUploadAbortedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DriveUploadAbortedError';
  }
}

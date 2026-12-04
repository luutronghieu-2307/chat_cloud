export interface DriveUploadResult {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export type DriveProgressCallback = (percent: number) => void;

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

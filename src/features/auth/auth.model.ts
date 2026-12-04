export interface AuthUser {
  id: string;
  email: string;
}

export interface UserTokenRecord {
  user_id: string;
  google_refresh_token: string;
  drive_folder_id: string | null;
  updated_at: string;
}

export interface GoogleTokenState {
  accessToken: string | null;
  expiresAt: number;
}

export interface UseAuthResult {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  driveFolderId: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  setDriveFolderId: (folderId: string) => Promise<void>;
  clearError: () => void;
}


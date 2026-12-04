import {
  APP_DRIVE_FOLDER_NAME,
  DEFAULT_MIME_TYPE,
  DRIVE_ERRORS,
  DRIVE_FILES_ENDPOINT,
  DRIVE_FOLDER_MIME,
  DRIVE_UPLOAD_ENDPOINT,
} from './drive.config';
import {
  DriveHttpError,
  type DriveProgressCallback,
  type DriveUploadResult,
} from './drive.model';

/**
 * Verifies an existing folder or finds/creates the dedicated PersonalCloudChat Drive folder.
 */
export async function findOrCreateAppFolder(
  accessToken: string,
  existingFolderId?: string | null
): Promise<string> {
  if (existingFolderId) {
    const verifyRes = await fetch(
      `${DRIVE_FILES_ENDPOINT}/${encodeURIComponent(existingFolderId)}?fields=id,trashed`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (verifyRes.status === 401) {
      throw new DriveHttpError(DRIVE_ERRORS.folderAccess, 401);
    }
    if (verifyRes.ok) {
      const folder = (await verifyRes.json()) as { id?: string; trashed?: boolean };
      if (folder.id && !folder.trashed) {
        return folder.id;
      }
    }
  }

  const query = encodeURIComponent(
    `name='${APP_DRIVE_FOLDER_NAME}' and mimeType='${DRIVE_FOLDER_MIME}' and trashed=false`
  );
  const searchRes = await fetch(`${DRIVE_FILES_ENDPOINT}?q=${query}&fields=files(id,name)&pageSize=1`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!searchRes.ok) {
    throw new DriveHttpError(`${DRIVE_ERRORS.folderAccess} (${searchRes.status})`, searchRes.status);
  }

  const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
  const matchedId = searchData.files?.[0]?.id;
  if (matchedId) {
    return matchedId;
  }

  const createRes = await fetch(DRIVE_FILES_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({
      name: APP_DRIVE_FOLDER_NAME,
      mimeType: DRIVE_FOLDER_MIME,
    }),
  });
  if (!createRes.ok) {
    throw new DriveHttpError(`${DRIVE_ERRORS.folderAccess} (${createRes.status})`, createRes.status);
  }

  const created = (await createRes.json()) as { id?: string };
  if (!created.id) {
    throw new DriveHttpError(DRIVE_ERRORS.folderAccess, 500);
  }
  return created.id;
}

/**
 * Uploads a file directly from the browser to Google Drive using Resumable Upload.
 */
export async function uploadFileToDrive(
  file: File,
  accessToken: string,
  folderId?: string | null,
  onProgress?: DriveProgressCallback
): Promise<DriveUploadResult> {
  const mimeType = file.type || DEFAULT_MIME_TYPE;
  const metadata: Record<string, unknown> = {
    name: file.name,
    mimeType,
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const initRes = await fetch(DRIVE_UPLOAD_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': mimeType,
      'X-Upload-Content-Length': String(file.size),
    },
    body: JSON.stringify(metadata),
  });

  if (!initRes.ok) {
    throw new DriveHttpError(`${DRIVE_ERRORS.initUpload} (${initRes.status})`, initRes.status);
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new DriveHttpError(DRIVE_ERRORS.missingUploadLocation, 500);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const data = JSON.parse(xhr.responseText) as { id: string };
        resolve({
          id: data.id,
          name: file.name,
          mimeType,
          size: file.size,
        });
      } else {
        reject(new DriveHttpError(`${DRIVE_ERRORS.uploadFailed} (${xhr.status})`, xhr.status));
      }
    };

    xhr.onerror = () => reject(new DriveHttpError(DRIVE_ERRORS.networkUpload, 0));
    xhr.send(file);
  });
}

/**
 * Downloads a private Google Drive file as a temporary Blob URL for secure viewing.
 */
export async function fetchDriveFileBlobUrl(
  fileId: string,
  accessToken: string
): Promise<string> {
  const res = await fetch(
    `${DRIVE_FILES_ENDPOINT}/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    throw new DriveHttpError(`${DRIVE_ERRORS.fetchMedia} (${res.status})`, res.status);
  }

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/**
 * Triggers a browser file download for a private Google Drive file and cleans up Blob URL.
 */
export async function downloadDriveFile(
  fileId: string,
  fileName: string,
  accessToken: string
): Promise<void> {
  const blobUrl = await fetchDriveFileBlobUrl(fileId, accessToken);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
}

/**
 * Deletes a file from Google Drive when removing a chat attachment (ignores 404).
 */
export async function deleteDriveFile(
  fileId: string,
  accessToken: string
): Promise<void> {
  const res = await fetch(`${DRIVE_FILES_ENDPOINT}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok && res.status !== 404) {
    throw new DriveHttpError(`${DRIVE_ERRORS.deleteFile} (${res.status})`, res.status);
  }
}


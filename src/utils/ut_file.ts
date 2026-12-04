const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;
const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'bmp',
  'svg',
  'heic',
  'avif',
]);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi']);
const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
const MAX_SEARCH_KEYWORD_LENGTH = 100;

export type ClassifiedMediaType = 'image' | 'video' | 'file';

/**
 * Formats byte size into a human-readable string such as "1.5 MB".
 */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    SIZE_UNITS.length - 1
  );
  const value = bytes / 1024 ** exponent;
  const formatted = exponent === 0 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, '');
  return `${formatted} ${SIZE_UNITS[exponent]}`;
}

/**
 * Determines whether a file belongs to image, video, or generic file category.
 */
export function classifyMessageType(
  mimeType: string | null | undefined,
  fileName?: string | null
): ClassifiedMediaType {
  const normalizedMime = (mimeType ?? '').toLowerCase();
  if (normalizedMime.startsWith('image/')) {
    return 'image';
  }
  if (normalizedMime.startsWith('video/')) {
    return 'video';
  }

  const ext = (fileName ?? '').split('.').pop()?.toLowerCase() ?? '';
  if (IMAGE_EXTENSIONS.has(ext)) {
    return 'image';
  }
  if (VIDEO_EXTENSIONS.has(ext)) {
    return 'video';
  }

  return 'file';
}

/**
 * Extracts http/https URLs from message text while trimming trailing punctuation.
 */
export function extractLinks(text: string | null | undefined): string[] {
  if (!text) {
    return [];
  }

  const matches = text.match(URL_REGEX) ?? [];
  return matches.map((url) => url.replace(/[.,;:!?)]+$/, ''));
}

/**
 * Returns true if the provided text contains at least one http/https URL.
 */
export function hasLinks(text: string | null | undefined): boolean {
  return extractLinks(text).length > 0;
}

/**
 * Sanitizes search input before embedding in PostgREST `.or(...)` filters.
 */
export function sanitizeSearchKeyword(raw: string): string {
  return raw
    .trim()
    .replace(/[,()\\*%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SEARCH_KEYWORD_LENGTH);
}


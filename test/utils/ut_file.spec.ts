import { describe, expect, it } from 'vitest';
import {
  classifyMessageType,
  extractLinks,
  formatFileSize,
  hasLinks,
  sanitizeSearchKeyword,
} from '@/utils/ut_file';

describe('ut_file', () => {
  describe('formatFileSize', () => {
    it('formats bytes, KB, MB, and GB accurately', () => {
      expect(formatFileSize(512)).toBe('512 B');
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(formatFileSize(2 * 1024 * 1024)).toBe('2 MB');
      expect(formatFileSize(1.5 * 1024 * 1024 * 1024)).toBe('1.5 GB');
    });

    it('handles zero, null, undefined, negative, and NaN safely', () => {
      expect(formatFileSize(0)).toBe('0 B');
      expect(formatFileSize(null)).toBe('0 B');
      expect(formatFileSize(undefined)).toBe('0 B');
      expect(formatFileSize(-100)).toBe('0 B');
      expect(formatFileSize(Number.NaN)).toBe('0 B');
    });
  });

  describe('classifyMessageType', () => {
    it('classifies by MIME type first', () => {
      expect(classifyMessageType('image/png', 'photo.bin')).toBe('image');
      expect(classifyMessageType('video/mp4', 'clip.bin')).toBe('video');
      expect(classifyMessageType('application/zip', 'archive.zip')).toBe('file');
    });

    it('falls back to file extension when MIME type is empty or generic', () => {
      expect(classifyMessageType('', 'avatar.WEBP')).toBe('image');
      expect(classifyMessageType('application/octet-stream', 'movie.mov')).toBe('video');
      expect(classifyMessageType(null, 'backup.tar.gz')).toBe('file');
      expect(classifyMessageType(undefined, undefined)).toBe('file');
    });
  });

  describe('extractLinks and hasLinks', () => {
    it('extracts http and https URLs and strips trailing punctuation', () => {
      const text = 'Check https://example.com/a?x=1, and http://test.dev/path).';
      expect(extractLinks(text)).toEqual([
        'https://example.com/a?x=1',
        'http://test.dev/path',
      ]);
      expect(hasLinks(text)).toBe(true);
    });

    it('returns empty array and false for null or plain text', () => {
      expect(extractLinks(null)).toEqual([]);
      expect(extractLinks('no links here')).toEqual([]);
      expect(hasLinks('')).toBe(false);
    });
  });

  describe('sanitizeSearchKeyword', () => {
    it('strips PostgREST special delimiters and collapses spaces', () => {
      expect(sanitizeSearchKeyword('  hello, (world)%*\\  test  ')).toBe('hello world test');
    });

    it('truncates excessively long keywords to 100 chars', () => {
      const longKeyword = 'a'.repeat(150);
      expect(sanitizeSearchKeyword(longKeyword)).toHaveLength(100);
    });
  });
});


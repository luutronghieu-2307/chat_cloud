import { describe, expect, it } from 'vitest';
import {
  formatDateDivider,
  formatMessageTime,
  isSameCalendarDay,
} from '@/utils/ut_date';

describe('ut_date', () => {
  it('formats local HH:mm message time', () => {
    const sample = new Date(2026, 11, 4, 9, 5, 0).toISOString();
    expect(formatMessageTime(sample)).toBe('09:05');
  });

  it('returns empty string for invalid or empty timestamps', () => {
    expect(formatMessageTime('')).toBe('');
    expect(formatMessageTime('invalid-date')).toBe('');
    expect(formatDateDivider('invalid-date')).toBe('');
  });

  it('checks whether two timestamps belong to the same local calendar day', () => {
    const morning = new Date(2026, 11, 4, 8, 0, 0).toISOString();
    const night = new Date(2026, 11, 4, 23, 59, 0).toISOString();
    const prevDay = new Date(2026, 11, 3, 23, 59, 0).toISOString();

    expect(isSameCalendarDay(morning, night)).toBe(true);
    expect(isSameCalendarDay(morning, prevDay)).toBe(false);
    expect(isSameCalendarDay('', morning)).toBe(false);
  });

  it('formats date dividers as Hôm nay, Hôm qua, or DD/MM/YYYY', () => {
    const now = new Date(2026, 11, 4, 15, 0, 0);
    const today = new Date(2026, 11, 4, 10, 0, 0).toISOString();
    const yesterday = new Date(2026, 11, 3, 20, 30, 0).toISOString();
    const older = new Date(2026, 0, 9, 12, 0, 0).toISOString();

    expect(formatDateDivider(today, now)).toBe('Hôm nay');
    expect(formatDateDivider(yesterday, now)).toBe('Hôm qua');
    expect(formatDateDivider(older, now)).toBe('09/01/2026');
  });
});


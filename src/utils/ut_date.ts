function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

function toValidDate(iso: string): Date | null {
  if (!iso) {
    return null;
  }
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats an ISO timestamp into local HH:mm format.
 */
export function formatMessageTime(iso: string): string {
  const date = toValidDate(iso);
  if (!date) {
    return '';
  }
  return `${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`;
}

/**
 * Checks whether two ISO timestamps fall on the same local calendar day.
 */
export function isSameCalendarDay(isoA: string, isoB: string): boolean {
  const dateA = toValidDate(isoA);
  const dateB = toValidDate(isoB);
  if (!dateA || !dateB) {
    return false;
  }

  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

/**
 * Formats an ISO timestamp as a Vietnamese date divider label.
 */
export function formatDateDivider(iso: string, now: Date = new Date()): string {
  const target = toValidDate(iso);
  if (!target) {
    return '';
  }

  const todayIso = now.toISOString();
  if (isSameCalendarDay(target.toISOString(), todayIso)) {
    return 'Hôm nay';
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameCalendarDay(target.toISOString(), yesterday.toISOString())) {
    return 'Hôm qua';
  }

  return `${padTwo(target.getDate())}/${padTwo(target.getMonth() + 1)}/${target.getFullYear()}`;
}


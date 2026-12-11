import type { Entry } from '../types/travel';

export function normalizeFourDigitTime(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 3) return `0${digits}`;
  if (digits.length >= 4) return digits.slice(0, 4);
  return '';
}

export function formatTimeRange(startTime: string, endTime: string): string {
  const start = normalizeFourDigitTime(startTime);
  const end = normalizeFourDigitTime(endTime);
  if (start && end) return `${start}–${end}`;
  if (start) return start;
  return '';
}

export function sortEntriesByTime(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) => {
    const aTime = normalizeFourDigitTime(a.startTime);
    const bTime = normalizeFourDigitTime(b.startTime);
    if (aTime && bTime) {
      if (aTime !== bTime) return aTime.localeCompare(bTime);
      return a.sortOrder - b.sortOrder;
    }
    if (aTime && !bTime) return -1;
    if (!aTime && bTime) return 1;
    return a.sortOrder - b.sortOrder;
  });
}

export function getDomainLabel(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

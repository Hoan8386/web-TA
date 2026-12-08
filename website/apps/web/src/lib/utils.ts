import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const MIN_TTS_SPEED = 0.75;
export const MAX_TTS_SPEED = 2.0;

export function clampTtsSpeed(speed?: number | null): number {
  if (typeof speed !== 'number' || Number.isNaN(speed) || !Number.isFinite(speed)) {
    return 1.0;
  }
  const clamped = Math.min(MAX_TTS_SPEED, Math.max(MIN_TTS_SPEED, speed));
  return Math.round(clamped * 100) / 100;
}

export interface ExamCountdownResult {
  status: 'none' | 'upcoming' | 'today' | 'passed';
  daysRemaining: number | null;
  label: string;
}

function parseDateOnlyUtc(value: Date | string): number | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  }

  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]) - 1;
    const day = Number(isoDateMatch[3]);
    return Date.UTC(year, month, day);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function getExamCountdown(
  targetDate?: Date | string | null,
  now: Date = new Date(),
): ExamCountdownResult {
  if (!targetDate) {
    return {
      status: 'none',
      daysRemaining: null,
      label: 'Chưa đặt ngày thi',
    };
  }

  const targetUtc = parseDateOnlyUtc(targetDate);
  if (targetUtc === null) {
    return {
      status: 'none',
      daysRemaining: null,
      label: 'Chưa đặt ngày thi',
    };
  }

  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((targetUtc - todayUtc) / msPerDay);

  if (diffDays > 0) {
    return {
      status: 'upcoming',
      daysRemaining: diffDays,
      label: `Còn ${diffDays} ngày`,
    };
  }

  if (diffDays === 0) {
    return {
      status: 'today',
      daysRemaining: 0,
      label: 'Hôm nay thi!',
    };
  }

  return {
    status: 'passed',
    daysRemaining: diffDays,
    label: `Đã qua ${Math.abs(diffDays)} ngày`,
  };
}

export function formatDisplayName(
  displayName?: string | null,
  email?: string | null,
): string {
  const cleanName = typeof displayName === 'string' ? displayName.trim() : '';
  if (cleanName) {
    return cleanName;
  }

  const cleanEmail = typeof email === 'string' ? email.trim() : '';
  if (cleanEmail) {
    const localPart = cleanEmail.split('@')[0]?.trim();
    if (localPart) {
      return localPart;
    }
    return cleanEmail;
  }

  return 'Người học';
}

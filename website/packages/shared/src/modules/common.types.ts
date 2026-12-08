/**
 * Common shared contracts, response envelopes, error codes, and domain enums
 * shared across @vocab/api and @vocab/web.
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'TOKEN_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNPROCESSABLE_ENTITY'
  | 'TOO_MANY_REQUESTS'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  details?: unknown;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorBody;
}

export type UserRole = 'USER' | 'ADMIN';
export type ThemeMode = 'light' | 'dark';
export type MasteryStatus = 'UNLEARNED' | 'LEARNING' | 'MASTERED';

export type PracticeMode =
  | 'FLASHCARD'
  | 'QUIZ'
  | 'LISTENING'
  | 'TYPING'
  | 'MATCHING'
  | 'MIXED_ARCADE';

export type PracticeSessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';

export type AiJobMode = 'TOPIC' | 'HIGHLIGHT' | 'OCR_FILE';
export type AiJobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export type CoinTransactionReason =
  | 'PRACTICE_REWARD'
  | 'STREAK_BONUS'
  | 'STORE_PURCHASE'
  | 'ADMIN_ADJUST';

export type StoreItemType = 'AVATAR' | 'WALLPAPER' | 'SPECIAL';

export const TTS_VOICES = ['Aria', 'Andrew', 'Sonia', 'Ryan'] as const;
export type TtsVoice = (typeof TTS_VOICES)[number];

export const SRS_INTERVAL_DAYS: Record<number, number> = {
  0: 0,
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};

export const PRACTICE_MODE_BASE_COINS: Record<PracticeMode, number> = {
  FLASHCARD: 5,
  QUIZ: 10,
  TYPING: 10,
  MATCHING: 10,
  LISTENING: 15,
  MIXED_ARCADE: 20,
};

export interface HealthStatusData {
  status: 'ok';
  service: string;
  version: string;
  database: 'up' | 'down';
  uptimeSeconds: number;
  timestamp: string;
}

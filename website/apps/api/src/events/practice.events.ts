import type { PracticeMode } from '@vocab/shared';

export const PRACTICE_COMPLETED_EVENT = 'practice.completed';

export interface PracticeCompletedEvent {
  userId: string;
  sessionId: string;
  mode: PracticeMode;
  wordsReviewed: number;
  correctWords: number;
  durationSeconds: number;
  baseCoins: number;
  completedAt: Date;
}

export interface PracticeCompletedRewardResult {
  coinsEarned: number;
  streakBonusCoins: number;
  newCoinBalance: number;
  currentStreak: number;
  longestStreak: number;
}

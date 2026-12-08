'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { UserRole } from '@vocab/shared';

export interface LayoutUserSummary {
  id?: string;
  email?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  role?: UserRole;
}

export interface LayoutStatusState {
  user: LayoutUserSummary | null;
  examName: string | null;
  examTargetDate: string | null;
  currentStreak: number;
  coinBalance: number;
  onLogout?: () => void;
}

interface LayoutStatusContextValue extends LayoutStatusState {
  updateLayoutStatus: (patch: Partial<LayoutStatusState>) => void;
  resetLayoutStatus: () => void;
}

const DEFAULT_LAYOUT_STATUS: LayoutStatusState = {
  user: null,
  examName: null,
  examTargetDate: null,
  currentStreak: 0,
  coinBalance: 0,
  onLogout: undefined,
};

const LayoutStatusContext = createContext<LayoutStatusContextValue | undefined>(
  undefined,
);

export function LayoutStatusProvider({
  children,
  initialStatus,
}: {
  children: React.ReactNode;
  initialStatus?: Partial<LayoutStatusState>;
}) {
  const [status, setStatus] = useState<LayoutStatusState>({
    ...DEFAULT_LAYOUT_STATUS,
    ...initialStatus,
  });

  const updateLayoutStatus = useCallback(
    (patch: Partial<LayoutStatusState>) => {
      setStatus((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const resetLayoutStatus = useCallback(() => {
    setStatus(DEFAULT_LAYOUT_STATUS);
  }, []);

  const value = useMemo<LayoutStatusContextValue>(
    () => ({
      ...status,
      updateLayoutStatus,
      resetLayoutStatus,
    }),
    [status, updateLayoutStatus, resetLayoutStatus],
  );

  return (
    <LayoutStatusContext.Provider value={value}>
      {children}
    </LayoutStatusContext.Provider>
  );
}

export function useLayoutStatus(): LayoutStatusContextValue {
  const ctx = useContext(LayoutStatusContext);
  if (!ctx) {
    throw new Error('useLayoutStatus must be used within LayoutStatusProvider');
  }
  return ctx;
}

'use client';

import React from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  Coins,
  Flame,
  LogOut,
  Menu,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import { useTheme } from '@/components/providers/theme-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDisplayName, getExamCountdown } from '@/lib/utils';
import { useLayoutStatus } from './layout-context';

export interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const {
    user,
    examName,
    examTargetDate,
    currentStreak,
    coinBalance,
    onLogout,
  } = useLayoutStatus();

  const countdown = getExamCountdown(examTargetDate);
  const displayName = formatDisplayName(user?.displayName, user?.email);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-sm lg:px-6">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu điều hướng"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Exam target countdown slot */}
        <Link
          href="/settings"
          className="hidden items-center gap-2 rounded-lg border border-border bg-background/80 px-3 py-1.5 text-xs transition-colors hover:bg-accent sm:inline-flex"
          title="Cập nhật mục tiêu kỳ thi"
        >
          <CalendarClock className="h-3.5 w-3.5 text-primary" />
          <span className="font-medium text-foreground">
            {examName || 'Mục tiêu thi'}
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="text-muted-foreground">{countdown.label}</span>
        </Link>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Streak slot */}
        <Badge
          variant="warning"
          className="gap-1.5 px-2.5 py-1 text-xs"
          aria-label={`Chuỗi học ${currentStreak} ngày`}
        >
          <Flame className="h-3.5 w-3.5" />
          <span>{currentStreak} ngày</span>
        </Badge>

        {/* Coin balance slot */}
        <Link href="/store" title="Xem cửa hàng tự thưởng">
          <Badge
            variant="outline"
            className="gap-1.5 px-2.5 py-1 text-xs hover:bg-accent"
            aria-label={`Số dư ${coinBalance} xu`}
          >
            <Coins className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>{coinBalance} xu</span>
          </Badge>
        </Link>

        {/* Theme toggle button */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={
            theme === 'dark'
              ? 'Chuyển sang giao diện sáng'
              : 'Chuyển sang giao diện tối'
          }
          title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>

        {/* User menu slot */}
        <div className="flex items-center gap-2 border-l border-border pl-2 sm:pl-3">
          <Link
            href="/settings"
            className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm transition-colors hover:bg-accent"
          >
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary text-secondary-foreground">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-4 w-4" />
              )}
            </span>
            <span className="hidden max-w-[140px] truncate text-sm font-medium md:inline">
              {displayName}
            </span>
          </Link>

          {onLogout && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onLogout}
              aria-label="Đăng xuất"
              title="Đăng xuất"
            >
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

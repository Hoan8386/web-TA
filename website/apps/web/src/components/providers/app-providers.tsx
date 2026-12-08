'use client';

import React, { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { createQueryClient } from '@/lib/query-client';
import { LayoutStatusProvider } from '@/components/layout/layout-context';
import { ThemeProvider, useTheme } from './theme-provider';

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" richColors />;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => createQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light">
        <LayoutStatusProvider>
          {children}
          <ThemedToaster />
        </LayoutStatusProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

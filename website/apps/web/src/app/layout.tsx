import type { Metadata } from 'next';
import React from 'react';
import { AppProviders } from '@/components/providers/app-providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Personal Vocabulary App — Sổ Tay Học Từ Vựng Cá Nhân',
  description:
    'Nền tảng tự học từ vựng tiếng Anh cá nhân với Lộ trình học, 6 chế độ luyện tập, lặp lại ngắt quãng SRS (Lv0–Lv5), AI & OCR và Gamification.',
};

const themeInitScript = `
(function() {
  try {
    var stored = window.localStorage.getItem('vocab-theme');
    var theme = stored === 'dark' || stored === 'light' ? stored : 'light';
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

import {
  BookOpen,
  BrainCircuit,
  FolderKanban,
  Home,
  Library,
  Map,
  Settings,
  ShieldCheck,
  Store,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/home', label: 'Trang chủ', icon: Home },
  { href: '/roadmaps', label: 'Lộ trình học', icon: Map },
  { href: '/decks', label: 'Bộ từ của tôi', icon: FolderKanban },
  { href: '/words', label: 'Kho từ tổng', icon: Library },
  { href: '/practice', label: 'Luyện tập', icon: BookOpen },
  { href: '/ai', label: 'Tạo từ AI & OCR', icon: BrainCircuit },
  { href: '/store', label: 'Cửa hàng', icon: Store },
  { href: '/settings', label: 'Cài đặt', icon: Settings },
  { href: '/admin', label: 'Quản trị', icon: ShieldCheck, adminOnly: true },
];

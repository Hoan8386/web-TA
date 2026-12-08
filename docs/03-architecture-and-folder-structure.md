# 03. Kiến trúc hệ thống & Cấu trúc thư mục (Phiên bản Cá nhân)

## 1. Mô hình kiến trúc: Modular Monolith gọn nhẹ
- **Backend (NestJS Modular Monolith):** Tách rõ 7 module nghiệp vụ (`auth`, `vocabulary`, `roadmaps`, `practice`, `ai-generator`, `gamification`, `admin`), kết nối trực tiếp **MySQL 8.0+**.
- **Frontend (Next.js App Router):** Mở trực tiếp vào Dashboard `/home` sau khi đăng nhập, không có trang bảng giá, banner quảng cáo hay modal nâng cấp VIP.
- **Không cần cổng thanh toán / webhook ngoài:** Chạy hoàn toàn khép kín trên máy cá nhân hoặc 1 VPS riêng.

---

## 2. Cấu trúc thư mục dự án đề xuất (Monorepo)

```text
E:\TA\web\
├── README.md
├── docker-compose.yml                 # MySQL 8.0, API, Web (+ Redis nếu dùng BullMQ)
├── docs/
│   ├── 01-tech-stack.md
│   ├── 02-modules-breakdown.md
│   ├── 03-architecture-and-folder-structure.md
│   └── 04-api-design.md
├── database/
│   ├── schema.sql                     # DDL MySQL 8.0+ (bản cá nhân, gọn sạch)
│   └── seeds/                         # Dữ liệu mẫu (store_items, sample_roadmaps)
├── apps/
│   ├── web/                           # Frontend (Next.js App Router + TypeScript)
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (auth)/
│   │   │   │   │   └── login/page.tsx
│   │   │   │   └── (dashboard)/
│   │   │   │       ├── layout.tsx     # Sidebar + Header + Streak + Exam Countdown
│   │   │   │       ├── home/page.tsx
│   │   │   │       ├── roadmap/[slug]/page.tsx
│   │   │   │       ├── decks/page.tsx # Thư mục & Bộ từ cá nhân
│   │   │   │       ├── words/page.tsx # Kho từ vựng & AI Generator
│   │   │   │       ├── practice/page.tsx
│   │   │   │       └── store/page.tsx # Cửa hàng tự thưởng (Avatar / Wallpaper)
│   │   │   ├── components/
│   │   │   │   ├── ui/                # shadcn/ui base components
│   │   │   │   ├── practice/          # Flashcard, Quiz, Listening, Typing, Matching, Arcade
│   │   │   │   ├── ai/                # Modal AI (Topic, Highlight, OCR)
│   │   │   │   └── srs/               # Modal Ôn tập SRS Lv0-Lv5
│   │   │   ├── hooks/                 # Custom React Query hooks
│   │   │   ├── stores/                # Zustand stores (practice session, audio, theme)
│   │   │   └── lib/                   # API client, utils, schemas (Zod)
│   │   └── package.json
│   │
│   └── api/                           # Backend (NestJS + Prisma + MySQL)
│       ├── prisma/
│       │   └── schema.prisma          # Đồng bộ với database/schema.sql
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── common/                # JwtAuthGuard, Pipes, Filters
│       │   ├── database/              # PrismaService
│       │   └── modules/
│       │       ├── auth/              # Login, Profile, Exam Countdown, TTS Prefs
│       │       ├── vocabulary/        # Folders, Decks, Words, Bulk Import/Export
│       │       ├── roadmaps/          # Roadmaps, Pin, Progress
│       │       ├── practice/          # 6 Game Modes, SRS Engine (Lv0-Lv5), Sessions
│       │       ├── ai-generator/      # Topic, Reading Highlight, Image/PDF OCR
│       │       ├── gamification/      # Coins, Streak, Heatmap, Store
│       │       └── admin/             # Roadmap CMS, Data Export/Backup
│       └── package.json
└── packages/
    └── shared/                        # Types/Interfaces dùng chung FE/BE/Extension
```

---

## 3. Các luồng nghiệp vụ cốt lõi (Core Data Flows)

### A. Luồng ôn tập SRS & Thưởng Xu
```mermaid
sequenceDiagram
    participant U as Người học (Web)
    participant API as Practice Module
    participant DB as MySQL 8.0
    participant G as Gamification Module

    U->>API: POST /practice/sessions/:id/finish (kết quả từng từ)
    API->>DB: Transaction: Lưu practice_sessions + Cập nhật user_word_progress (srs_level, next_review_at)
    API->>G: Emit event practice.completed (userId, mode, score)
    G->>DB: Cộng xu vào coin_transactions & users.coin_balance + Cập nhật daily_activity_logs & streak
    API-->>U: Trả về tổng kết phiên học (xu nhận được, từ lên cấp SRS, streak mới)
```

### B. Luồng AI Tạo từ / OCR Ảnh-PDF (Không giới hạn)
1. Người dùng nhập chủ đề, bôi đen đoạn đọc hiểu hoặc tải ảnh/PDF tại `POST /ai/...`.
2. Backend (hoặc Worker) gửi nội dung tới Gemini/OpenAI API bằng API Key cá nhân, yêu cầu trả về JSON chuẩn (`term, ipa, pos, meaning, example_en, example_vi`).
3. Lưu log vào `ai_generation_jobs` trong MySQL và trả danh sách Preview về Frontend.
4. Người dùng chọn các từ muốn giữ → bấm lưu hàng loạt vào Deck đích.

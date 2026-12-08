# Personal Vocabulary App — Nền tảng Học Từ Vựng Tiếng Anh Cá Nhân

## 1. Tên hệ thống & Mục tiêu

- **Tên hệ thống:** **Personal Vocabulary App** (Nền tảng Học Từ Vựng Tiếng Anh Cá Nhân).
- **Mục tiêu:**
  - Xây dựng ứng dụng web học từ vựng tiếng Anh dành riêng cho cá nhân, gom trọn quy trình tự học vào một hệ thống khép kín: **Lộ trình học → Kho từ vựng không giới hạn → 6 chế độ luyện tập → Lặp lại ngắt quãng SRS (Lv0–Lv5) → Tạo từ bằng AI & OCR → Gamification & Cửa hàng tự thưởng**.
  - **Không có yếu tố thương mại hóa:** Loại bỏ hoàn toàn gói VIP/PRO, Paywall khóa bộ từ, giới hạn số từ, giới hạn lượt gọi AI theo ngày, cổng thanh toán VietQR, Affiliate và quảng cáo.
  - Chạy gọn nhẹ trên máy cá nhân Windows (Node.js + MySQL 8.0) hoặc triển khai bằng Docker Compose lên VPS riêng.

---

## 2. Người dùng

- **Người học cá nhân (`USER`):** Tự tổ chức thư mục/bộ từ không giới hạn, theo học lộ trình ôn thi (IELTS, TOEIC, THPT, SAT...), luyện tập 6 chế độ, ôn tập SRS theo lịch, dùng AI/OCR tạo từ bằng API key cá nhân, theo dõi Streak/Heatmap và đổi xu lấy Avatar/Hình nền tạo động lực.
- **Quản trị nội dung cá nhân (`ADMIN`):** Chính chủ hệ thống (tài khoản cá nhân được cấp quyền `ADMIN` mặc định khi khởi tạo) để tự thêm/sửa/xóa lộ trình, import bộ từ chuẩn, thêm vật phẩm cửa hàng và xuất/nhập bản sao lưu toàn bộ dữ liệu học tập (JSON/CSV).

---

## 3. Tech Stack đã chốt

Tất cả các module phải tuân thủ thống nhất bộ công nghệ sau (đã chốt rõ từng lựa chọn, không dùng phương án thay thế):

| Hạng mục | Công nghệ đã chốt | Ghi chú triển khai |
| :--- | :--- | :--- |
| **Quản lý Monorepo** | **pnpm Workspaces** (Node.js `22 LTS`, pnpm `11+`) | 3 workspace trong `website/`: `apps/web`, `apps/api`, `packages/shared`. |
| **Frontend** | **Next.js 15 (App Router)** + React 19 + TypeScript 5 | Render nhanh, điều hướng mượt vào `/home` sau đăng nhập. |
| **Styling & UI** | **Tailwind CSS v4** + **shadcn/ui** + **Lucide Icons** | Phong cách "vở ghi chép" (notebook theme), hỗ trợ Light/Dark mode. |
| **State & Form (FE)** | **TanStack Query v5** + **Zustand v5** + **React Hook Form** + **Zod** | Query quản lý cache API; Zustand quản lý phiên học, audio, auth, theme. |
| **Animation & Game** | **Framer Motion** + **HTML5 Canvas** | Lật thẻ Flashcard mượt và mini-game Arcade ôn từ vựng. |
| **Backend** | **NestJS 11 (Modular Monolith)** + TypeScript 5 | Prefix `/api/v1`, chuẩn response `{ success, data, meta }`, `ValidationPipe` toàn cục. |
| **ORM & Database** | **Prisma ORM** + **MySQL 8.0+** (`InnoDB`, `utf8mb4_unicode_ci`) | Kết nối MySQL 8.0 local (Windows Service `MySQL80` cổng `3306`) hoặc Docker `mysql:8.0`. |
| **Giao tiếp nội bộ / Queue** | **`@nestjs/event-emitter`** + Background Job lưu trong MySQL (`ai_generation_jobs`) | Không bắt buộc Redis/BullMQ ở phiên bản cá nhân để chạy trực tiếp trên Windows. |
| **Authentication** | **JWT** (`Access Token` qua Bearer header + `Refresh Token` qua `HttpOnly Cookie`), `bcryptjs`, `passport-jwt` | Mặc định Email + Password cho chạy local; hỗ trợ thêm endpoint Email OTP và Google OAuth tùy chọn qua `.env`. |
| **AI & OCR** | **Google Gemini API** (`@google/genai`, model `gemini-2.5-flash`) + `pdf-parse` + `mammoth` | Dùng `GEMINI_API_KEY` cá nhân trong `.env`; có adapter mock cho kiểm thử tự động offline. |
| **Text-to-Speech (TTS)** | **Edge Neural Voices** (`msedge-tts`, giọng *Aria, Andrew, Sonia, Ryan*) + cache MP3 cục bộ + fallback **Web Speech API** | Cache file audio tại `website/uploads/tts/` theo `(term + voice + speed)` để tránh gọi lặp. |
| **Lưu trữ file** | **Local Disk** (`website/uploads/{tts,avatars,wallpapers,ocr}`) | Serve tĩnh qua NestJS tại đường dẫn `/uploads/*`. |
| **Kiểm thử (Test)** | **Jest + Supertest** (Backend) · **Vitest + React Testing Library** (Frontend) | Chạy độc lập không phụ thuộc dịch vụ ngoài. |

---

## 4. Thiết kế Cơ sở dữ liệu (MySQL 8.0+)

Toàn bộ DDL được định nghĩa sẵn ở module `SETUP` tại `website/database/schema.sql` và đồng bộ 1-1 với `website/apps/api/prisma/schema.prisma` (engine `InnoDB`, charset `utf8mb4`, collation `utf8mb4_unicode_ci`):

1. **`users`**: `id`, `email` (unique), `password_hash`, `display_name`, `avatar_url`, `active_wallpaper_url`, `role` (`USER` | `ADMIN`), `coin_balance`, `current_streak`, `longest_streak`, `last_study_date`, `exam_name`, `exam_target_date`, `reminder_time`, `tts_voice`, `tts_speed`, `theme` (`light` | `dark`), `created_at`, `updated_at`.
2. **`refresh_tokens` & `otp_codes`**: quản lý phiên refresh token (hashed) và mã OTP 6 số có hạn dùng.
3. **`folders`**: `id`, `user_id`, `name`, `icon`, `color`, `sort_order`, `created_at`, `updated_at`.
4. **`decks`**: `id`, `user_id`, `folder_id` (nullable), `roadmap_id` (nullable), `title`, `description`, `cover_image`, `sort_order`, `is_system`, `created_at`, `updated_at`.
5. **`words`**: `id`, `deck_id`, `term`, `ipa`, `part_of_speech`, `meaning`, `example_en`, `example_vi`, `audio_url`, `image_url`, `note`, `sort_order`, `created_at`, `updated_at`. Có **FULLTEXT INDEX** trên `(term, meaning)`.
6. **`roadmaps`**: `id`, `slug` (unique), `title`, `description`, `category`, `level`, `cover_image`, `is_published`, `created_at`, `updated_at`.
7. **`user_pinned_roadmaps`**: khóa chính tổng hợp `(user_id, roadmap_id)`, `pinned_at`.
8. **`user_word_progress`**: `id`, `user_id`, `word_id` (unique `(user_id, word_id)`), `srs_level` (`0..5`), `mastery_status` (`UNLEARNED` | `LEARNING` | `MASTERED`), `is_manual_mastered`, `correct_count`, `wrong_count`, `last_reviewed_at`, `next_review_at`, `updated_at`. Có **Composite Index** `(user_id, next_review_at, srs_level)`.
9. **`practice_sessions`**: `id`, `user_id`, `deck_id`, `roadmap_id`, `mode` (`FLASHCARD` | `QUIZ` | `LISTENING` | `TYPING` | `MATCHING` | `MIXED_ARCADE`), `total_words`, `correct_words`, `accuracy_pct`, `duration_seconds`, `coins_earned`, `status`, `config_json`, `started_at`, `finished_at`.
10. **`practice_session_items`**: `id`, `session_id`, `word_id`, `is_correct`, `user_answer`, `response_time_ms`, `prev_srs_level`, `new_srs_level`.
11. **`ai_generation_jobs`**: `id`, `user_id`, `target_deck_id`, `mode` (`TOPIC` | `HIGHLIGHT` | `OCR_FILE`), `input_payload`, `source_file_path`, `status` (`PENDING` | `PROCESSING` | `COMPLETED` | `FAILED`), `result_words_json`, `error_message`, `created_at`, `completed_at`.
12. **`coin_transactions`**: `id`, `user_id`, `amount`, `reason` (`PRACTICE_REWARD` | `STREAK_BONUS` | `STORE_PURCHASE` | `ADMIN_ADJUST`), `reference_id`, `balance_after`, `created_at`.
13. **`daily_activity_logs`**: `id`, `user_id`, `activity_date` (unique `(user_id, activity_date)`), `words_reviewed`, `sessions_completed`, `study_seconds`, `coins_earned`.
14. **`store_items`**: `id`, `type` (`AVATAR` | `WALLPAPER` | `SPECIAL`), `name`, `description`, `image_url`, `price_coins`, `is_active`, `created_at`.
15. **`user_store_items`**: `id`, `user_id`, `item_id` (unique `(user_id, item_id)`), `is_equipped`, `purchased_at`.

---

## 5. Cấu trúc thư mục `website/` & Phân quyền sở hữu file theo Module

Cấu trúc được thiết kế để các developer làm việc **song song trên nhiều module mà không đụng file chung**. Module `SETUP` tạo sẵn khung, đăng ký sẵn 7 module NestJS trong `app.module.ts`, cài sẵn toàn bộ thư viện cốt lõi trong `package.json`, tạo sẵn schema Prisma và file type rỗng theo từng module.

```text
website/
├── package.json                           # [SETUP] Workspace scripts (dev, build, test, lint, db:*)
├── pnpm-workspace.yaml                    # [SETUP] apps/*, packages/*
├── docker-compose.yml                     # [SETUP] MySQL 8.0, API, Web (tùy chọn chạy Docker)
├── .env.example                           # [SETUP] Biến môi trường mẫu (DB, JWT, GEMINI_API_KEY, OAuth)
├── database/
│   ├── schema.sql                         # [SETUP] DDL MySQL 8.0+ hoàn chỉnh
│   └── seeds/                             # [SETUP] Dữ liệu mẫu (user mặc định, roadmaps, decks, store_items)
├── uploads/                               # [SETUP] Local storage (tts/, avatars/, wallpapers/, ocr/)
├── packages/
│   └── shared/                            # Types/DTO/Enums dùng chung FE & BE
│       ├── package.json                   # [SETUP]
│       ├── tsconfig.json                  # [SETUP]
│       └── src/
│           ├── index.ts                   # [SETUP] Re-export tất cả file trong modules/
│           └── modules/
│               ├── common.types.ts        # [SETUP] ApiResponse, PaginationMeta, ErrorCode
│               ├── auth.types.ts          # [AUTH]
│               ├── vocabulary.types.ts    # [VOCAB]
│               ├── roadmaps.types.ts      # [ROADMAPS]
│               ├── practice.types.ts      # [SRS_PRACTICE, PRACTICE_MODES]
│               ├── ai.types.ts            # [AI_GEN]
│               ├── gamification.types.ts  # [GAMIFICATION]
│               └── admin.types.ts         # [ADMIN]
└── apps/
    ├── api/                               # Backend NestJS 11 + Prisma + MySQL
    │   ├── package.json                   # [SETUP] Cài sẵn toàn bộ dependencies để tránh conflict
    │   ├── tsconfig.json                  # [SETUP]
    │   ├── .env.example                   # [SETUP]
    │   ├── prisma/
    │   │   ├── schema.prisma              # [SETUP] Toàn bộ 15 bảng đồng bộ schema.sql
    │   │   └── seed.ts                    # [SETUP] Seed tài khoản cá nhân (ADMIN), lộ trình & vật phẩm mẫu
    │   └── src/
    │       ├── main.ts                    # [SETUP] Prefix /api/v1, CORS, CookieParser, ValidationPipe, /uploads
    │       ├── app.module.ts              # [SETUP] Đăng ký sẵn 7 feature modules + EventEmitter + Prisma
    │       ├── common/                    # [SETUP] JwtAuthGuard, AdminGuard, CurrentUser, ResponseInterceptor, ExceptionFilter
    │       ├── database/                  # [SETUP] PrismaModule, PrismaService
    │       ├── events/                    # [SETUP] practice.events.ts (PracticeCompletedEvent)
    │       └── modules/
    │           ├── auth/                  # [AUTH] /auth/*, /users/me
    │           ├── vocabulary/            # [VOCAB] /folders, /decks, /words, TTS audio service
    │           ├── roadmaps/              # [ROADMAPS] /roadmaps, /roadmaps/:slug, /roadmaps/:id/pin
    │           ├── practice/              # [SRS_PRACTICE] /srs/summary, /practice/sessions/*, /practice/history
    │           │   └── modes/             # [PRACTICE_MODES] Scoring/logic bổ sung cho Listening, Matching, Arcade
    │           ├── ai-generator/          # [AI_GEN] /ai/generate-topic, /extract-highlight, /extract-file, /jobs/:jobId
    │           ├── gamification/          # [GAMIFICATION] /gamification/*, /store/*, listener practice.completed
    │           └── admin/                 # [ADMIN] /admin/roadmaps, /admin/store/items, /admin/export, /admin/import
    └── web/                               # Frontend Next.js 15 + Tailwind v4 + shadcn/ui
        ├── package.json                   # [SETUP] Cài sẵn toàn bộ dependencies
        ├── next.config.ts                 # [SETUP]
        ├── tsconfig.json                  # [SETUP]
        ├── .env.example                   # [SETUP]
        └── src/
            ├── app/
            │   ├── layout.tsx             # [SETUP] Root layout, QueryProvider, ThemeProvider, Toaster
            │   ├── globals.css            # [SETUP] Tailwind v4 + Notebook theme CSS variables
            │   ├── page.tsx               # [SETUP] Redirect /home hoặc /login
            │   ├── (auth)/
            │   │   └── login/page.tsx     # [AUTH] Đăng nhập / Đăng ký / OTP / OAuth
            │   └── (dashboard)/
            │       ├── layout.tsx         # [SETUP] Khung Sidebar + Header + Main slot
            │       ├── home/page.tsx      # [DASHBOARD] Trang chủ tổng quan tích hợp mọi widget
            │       ├── settings/page.tsx  # [AUTH] Hồ sơ, ngày thi mục tiêu, nhắc học, giọng & tốc độ TTS
            │       ├── decks/
            │       │   ├── page.tsx       # [VOCAB] Quản lý Thư mục & Bộ từ cá nhân
            │       │   └── [deckId]/page.tsx # [VOCAB] Chi tiết bộ từ, bảng từ, bulk add, lọc, TTS
            │       ├── words/page.tsx     # [VOCAB] Kho từ tổng ([AI_GEN] gắn nút mở modal AI)
            │       ├── roadmaps/page.tsx  # [ROADMAPS] Danh sách lộ trình, lọc category & tìm kiếm
            │       ├── roadmap/[slug]/page.tsx # [ROADMAPS] Chi tiết lộ trình & toàn bộ deck mở 100%
            │       ├── practice/page.tsx  # [SRS_PRACTICE] Phiên học & cấu hình ([PRACTICE_MODES] đăng ký 3 mode mới)
            │       ├── ai/page.tsx        # [AI_GEN] Trang tạo từ bằng AI (3 tab: Chủ đề, Đọc hiểu, OCR)
            │       ├── store/page.tsx     # [GAMIFICATION] Cửa hàng Avatar, Hình nền, Tải ảnh tùy chỉnh
            │       └── admin/page.tsx     # [ADMIN] CMS Lộ trình, Vật phẩm & Sao lưu Export/Import
            ├── components/
            │   ├── ui/                    # [SETUP] shadcn/ui base components
            │   ├── layout/                # [SETUP] Sidebar, Header shell ([DASHBOARD] đồng bộ badge sống)
            │   ├── auth/                  # [AUTH]
            │   ├── vocabulary/            # [VOCAB]
            │   ├── roadmaps/              # [ROADMAPS]
            │   ├── practice/              # [SRS_PRACTICE] Flashcard, Quiz, Typing; [PRACTICE_MODES] Listening, Matching, Arcade
            │   ├── srs/                   # [SRS_PRACTICE] Modal Ôn tập SRS Lv0-Lv5
            │   ├── ai/                    # [AI_GEN] Modal & 3 tab AI Generator + Preview table
            │   ├── gamification/          # [GAMIFICATION] Stats, Streak 7 ngày, Heatmap 365 ngày, StoreGrid
            │   ├── admin/                 # [ADMIN] RoadmapCms, StoreCms, BackupPanel
            │   └── dashboard/             # [DASHBOARD] Widget ghép nối trang chủ
            ├── features/                  # API client + React Query hooks + Zod schemas tách riêng từng module
            │   ├── auth/                  # [AUTH]
            │   ├── vocabulary/            # [VOCAB]
            │   ├── roadmaps/              # [ROADMAPS]
            │   ├── practice/              # [SRS_PRACTICE, PRACTICE_MODES]
            │   ├── ai/                    # [AI_GEN]
            │   ├── gamification/          # [GAMIFICATION]
            │   └── admin/                 # [ADMIN]
            ├── stores/
            │   ├── auth.store.ts          # [AUTH]
            │   ├── theme.store.ts         # [AUTH]
            │   ├── audio.store.ts         # [AUTH]
            │   └── practice.store.ts      # [SRS_PRACTICE]
            └── lib/
                ├── api-client.ts          # [SETUP] HTTP client tự gắn Bearer token & refresh cookie
                ├── query-client.ts        # [SETUP]
                ├── tts-player.ts          # [SETUP] Wrapper gọi API TTS + fallback Web Speech API
                └── utils.ts               # [SETUP] cn(), date/countdown helpers
```

---

## 6. Quy tắc API & Tích hợp liên Module

- **Base URL:** `http://localhost:4000/api/v1` (mặc định; cấu hình qua `NEXT_PUBLIC_API_URL`).
- **Frontend Port mặc định:** `3000` (khi chạy kiểm thử tự động có thể dùng biến `PORT` ngẫu nhiên còn trống và tắt server sau khi kiểm thử xong).
- **Chuẩn Response thống nhất:**
  ```json
  {
    "success": true,
    "data": {},
    "meta": { "page": 1, "limit": 20, "total": 100 }
  }
  ```
- **Sự kiện giữa `SRS_PRACTICE` và `GAMIFICATION`:**
  - Khi kết thúc phiên học (`POST /practice/sessions/:id/finish`), `PracticeService` cập nhật `practice_sessions` + `user_word_progress` trong MySQL transaction, sau đó phát sự kiện `practice.completed` (`PracticeCompletedEvent`: `userId`, `sessionId`, `mode`, `wordsReviewed`, `correctWords`, `durationSeconds`, `baseCoins`).
  - `GamificationService` lắng nghe `@OnEvent('practice.completed')` (chạy đồng bộ qua `emitAsync` để API finish trả về luôn `coinsEarned`, `newBalance`, `newStreak` chính xác cho Frontend).
- **Quy ước thưởng Xu theo chế độ:** Flashcard `+5 xu`, Quiz `+10 xu`, Typing `+10 xu`, Matching `+10 xu`, Listening `+15 xu`, Mixed/Arcade `+20 xu` (cộng thêm thưởng mốc Streak 7/14/30 ngày).
- **Quy ước chu kỳ SRS (`Lv0 – Lv5`):**
  - `Lv0`: 0 ngày (ôn lại ngay) · `Lv1`: +1 ngày · `Lv2`: +3 ngày · `Lv3`: +7 ngày · `Lv4`: +14 ngày · `Lv5`: +30 ngày (tự động gắn `MASTERED`).
  - Trả lời đúng: tăng 1 cấp (tối đa `Lv5`); trả lời sai: hạ về `Lv0` (đặt `next_review_at = NOW()`).

---

## 7. Lệnh cài đặt, chạy và kiểm thử (Windows PowerShell)

Thực thi tại thư mục `website/`:

```powershell
# 1. Cài đặt toàn bộ dependencies cho monorepo
cd website
pnpm install

# 2. Cấu hình biến môi trường (copy từ mẫu và điền thông số MySQL / JWT / GEMINI_API_KEY)
Copy-Item .env.example .env
Copy-Item apps\api\.env.example apps\api\.env
Copy-Item apps\web\.env.example apps\web\.env

# 3. Tạo database, đồng bộ Prisma schema và nạp dữ liệu mẫu (MySQL 8.0)
pnpm db:generate
pnpm db:push
pnpm db:seed

# 4. Chạy phát triển (song song Backend API + Frontend Web)
pnpm dev
# Hoặc chạy riêng từng app:
pnpm --filter @vocab/api dev
pnpm --filter @vocab/web dev

# 5. Kiểm tra kiểu TypeScript, lint và build toàn bộ dự án
pnpm typecheck
pnpm lint
pnpm build

# 6. Chạy kiểm thử tự động (Backend Jest + Frontend Vitest)
pnpm test
pnpm --filter @vocab/api test
pnpm --filter @vocab/web test
```

*(Tùy chọn chạy bằng Docker Compose khi bật Docker Desktop: `docker compose up -d --build` tại thư mục `website/`.)*

---

## 8. Giả định

Các điểm chưa quy định cụ thể hoặc có nhiều phương án trong tài liệu gốc được chốt theo hướng tối ưu nhất cho môi trường Windows cá nhân và phát triển song song:

1. **Tệp `database/schema.sql` chưa tồn tại trong kho gốc:** `README.md` và `docs/03-architecture-and-folder-structure.md` có liệt kê `database/schema.sql`, nhưng thư mục gốc hiện chỉ có `README.md` và `docs/01..04`. Vì vậy module `SETUP` sẽ tạo mới đầy đủ `website/database/schema.sql`, `website/apps/api/prisma/schema.prisma` và dữ liệu seed khớp 100% với đặc tả các module.
2. **Toàn bộ mã nguồn đặt trong `website/`:** Theo quy tắc vận hành của đội, toàn bộ `apps/`, `packages/`, `database/`, `uploads/`, `docker-compose.yml` nằm gọn trong `website/` (không sửa hay thêm file ngoài `website/` và `.ai-team/`).
3. **Chọn Prisma ORM thay vì Drizzle ORM:** Tài liệu gợi ý Prisma hoặc Drizzle; chốt **Prisma ORM** vì tương thích tốt với NestJS, sinh type TypeScript mạnh và quản lý schema MySQL 8.0 đơn giản cho nhiều dev cùng dùng.
4. **Bỏ qua Redis / BullMQ ở bản MVP cá nhân:** Tài liệu ghi rõ Redis/BullMQ là *tùy chọn* cho 1 người dùng. Hệ thống chạy hoàn toàn trên **Next.js + NestJS + MySQL 8.0** (đã có Windows Service `MySQL80` chạy sẵn trên máy ở cổng `3306`), dùng `@nestjs/event-emitter` cho sự kiện nội bộ và bảng `ai_generation_jobs` cho tiến trình OCR/AI bất đồng bộ.
5. **Chốt Google Gemini (`gemini-2.5-flash`) & Local Disk:** Dùng Gemini API làm nhà cung cấp AI/OCR duy nhất (có free tier tốt, hỗ trợ trực tiếp cả văn bản và ảnh/PDF) qua biến `GEMINI_API_KEY`; lưu file audio TTS, avatar, hình nền tại `website/uploads/`. Khi chưa cấu hình `GEMINI_API_KEY`, hệ thống báo lỗi cấu hình rõ ràng trên UI và hỗ trợ mock provider trong test tự động.
6. **Xác thực ưu tiên Email + Password cho chạy local:** Hỗ trợ đăng ký/đăng nhập Email + Password hoạt động ngay không cần SMTP hay Google Cloud credentials; đồng thời cung cấp sẵn endpoint `/auth/otp/request`, `/auth/otp/verify` (log mã OTP ra console khi chưa cấu hình SMTP) và `/auth/oauth/google` (kích hoạt khi có `GOOGLE_CLIENT_ID`).
7. **Tài khoản cá nhân mặc định khi seed:** Script seed tạo 1 tài khoản cá nhân mẫu có vai trò `ADMIN` (thông tin đăng nhập demo ghi trong `.env.example` / `README` của `website/`, không hardcode mật khẩu thật) để người dùng dùng ngay cả tính năng học tập lẫn quản trị `/admin`.
8. **TTS ưu tiên Edge Neural Voices + Fallback trình duyệt:** Backend sinh và cache MP3 từ Edge TTS (`Aria`, `Andrew`, `Sonia`, `Ryan`, tốc độ `0.75x – 2.0x`); nếu máy ngoại tuyến hoặc dịch vụ TTS lỗi mạng, Frontend tự động fallback sang Web Speech API của trình duyệt để không gián đoạn việc luyện nghe.
9. **Chrome Extension là phần mở rộng tùy chọn ngoài phạm vi web MVP:** `docs/02-modules-breakdown.md` ghi lưu từ từ Chrome Extension là tùy chọn mở rộng; API `POST /decks/:deckId/words/bulk` và `packages/shared` được thiết kế mở sẵn để dễ tích hợp extension về sau.

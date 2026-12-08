# Thiết kế Kỹ thuật — Module SETUP (Khởi tạo Dự án, Hạ tầng & Trang Khung)

> **Phạm vi:** Thiết kế toàn bộ kiến trúc nền, cấu trúc thư mục `website/`, quy ước dùng chung cho toàn dự án (tên bảng, Prisma, REST API, định dạng lỗi, sự kiện nội bộ), DDL MySQL 8.0+ (16 bảng vật lý), khung Backend NestJS 11, khung Frontend Next.js 15 và bộ lệnh cài đặt/chạy/kiểm thử trên Windows PowerShell.
> **Mục tiêu cốt lõi:** Mọi module chức năng sau (`AUTH`, `VOCAB`, `ROADMAPS`, `GAMIFICATION`, `ADMIN`, `SRS_PRACTICE`, `AI_GEN`, `PRACTICE_MODES`, `DASHBOARD`) đều nằm gọn trong thư mục riêng, phát triển song song không xung đột file chung.

---

## 1. Tổng quan giải pháp

### 1.1 Kiến trúc tổng thể

**Personal Vocabulary App** sử dụng kiến trúc **Modular Monolith** gọn nhẹ chạy khép kín trên máy cá nhân Windows (Node.js 22 LTS + pnpm 11+ + MySQL 8.0 Service `MySQL80`) hoặc Docker Compose, loại bỏ hoàn toàn yếu tố thương mại hóa (không VIP/PRO, không Paywall, không giới hạn từ/AI, không VietQR/Affiliate).

```mermaid
flowchart LR
    Browser["Trình duyệt (Web App)"] --> Web["@vocab/web\nNext.js 15 App Router\nPort 3000"]
    Web -->|"REST /api/v1 + HttpOnly Cookie"| Api["@vocab/api\nNestJS 11 Modular Monolith\nPort 4000"]
    Web -->|"Static /uploads/*"| Api
    Api -->|"Prisma ORM (InnoDB / utf8mb4)"| MySQL[("MySQL 8.0+\nService MySQL80 :3306")]
    Api -->|"Local Disk"| Uploads[("website/uploads/\ntts, avatars, wallpapers, ocr")]
    Api -.->|"In-process EventEmitter2"| Events["practice.completed\nPractice -> Gamification"]
    Web -.->|"Types & Contracts"| Shared["@vocab/shared"]
    Api -.->|"Types & Contracts"| Shared
```

### 1.2 Công nghệ & Công cụ đã chốt

| Hạng mục | Công cụ / Phiên bản | Vai trò |
| :--- | :--- | :--- |
| **Runtime & Monorepo** | Node.js `22 LTS` + `pnpm 11+` Workspaces | 3 gói trong `website/`: `@vocab/shared`, `@vocab/api`, `@vocab/web`. |
| **Database** | **MySQL 8.0+** (`InnoDB`, `utf8mb4_unicode_ci`) | Lưu trữ toàn bộ 16 bảng vật lý; ACID Transaction cho SRS và sổ cái xu. |
| **Backend** | **NestJS 11** + **Prisma ORM 6** + TypeScript 5 | REST API prefix `/api/v1`, `EventEmitterModule`, `ServeStaticModule`, `Passport JWT`. |
| **Frontend** | **Next.js 15 (App Router)** + React 19 + **Tailwind CSS v4** | Giao diện phong cách "vở ghi chép" (Notebook theme, Light/Dark mode), shadcn/ui, Lucide Icons. |
| **State / Form / Motion** | TanStack Query v5, Zustand v5, React Hook Form, Zod, Framer Motion, Sonner | Quản lý cache API, phiên học, form validation, animation và thông báo. |
| **AI & TTS (nền tảng sẵn)** | `@google/genai` (`gemini-2.5-flash`), `pdf-parse`, `mammoth`, `msedge-tts` + fallback Web Speech API | Cài sẵn dependency ở `SETUP`; `tts-player.ts` cung cấp fallback offline sẵn ở FE. |
| **Testing & Quality** | Jest + Supertest (BE), Vitest + React Testing Library + jsdom (FE), ESLint 9, `tsc --noEmit` | Chạy hoàn toàn offline trên Windows PowerShell. |

### 1.3 Cấu trúc thư mục toàn bộ `website/`

Toàn bộ mã nguồn dự án đặt trong `website/`. Mỗi file/thư mục được gán chủ sở hữu module rõ ràng:

```text
website/
├── package.json                               # [SETUP] Root scripts (dev, build, test, lint, typecheck, db:*)
├── pnpm-workspace.yaml                        # [SETUP] packages: ["apps/*", "packages/*"]
├── tsconfig.base.json                         # [SETUP] Base TypeScript compiler options
├── docker-compose.yml                         # [SETUP] mysql:8.0, api, web (tùy chọn chạy Docker)
├── .env.example                               # [SETUP] Biến môi trường mẫu ở root (Docker / DB)
├── .gitignore                                 # [SETUP] Bỏ qua node_modules, dist, .next, .env, uploads/*
├── database/
│   ├── schema.sql                             # [SETUP] DDL MySQL 8.0+ hoàn chỉnh 16 bảng
│   ├── init-db.mjs                            # [SETUP] Script Node (mysql2) tạo DB utf8mb4 không cần mysql.exe trong PATH
│   └── seeds/
│       └── seed-data.json                     # [SETUP] Dữ liệu mẫu (roadmaps, decks, words, store_items) dùng chung
├── uploads/
│   ├── tts/.gitkeep                           # [SETUP] Cache MP3 giọng đọc Edge TTS
│   ├── avatars/.gitkeep                       # [SETUP] Ảnh đại diện người dùng / cửa hàng
│   ├── wallpapers/.gitkeep                    # [SETUP] Hình nền truyền cảm hứng
│   └── ocr/.gitkeep                           # [SETUP] Ảnh/PDF/DOCX tạm cho AI OCR
├── packages/
│   └── shared/                                # Workspace: @vocab/shared
│       ├── package.json                       # [SETUP] Build ra dist/ (CJS + d.ts) cho BE & transpile cho FE
│       ├── tsconfig.json                      # [SETUP]
│       └── src/
│           ├── index.ts                       # [SETUP] Re-export tất cả file trong src/modules/
│           └── modules/
│               ├── common.types.ts            # [SETUP] ApiResponse, ApiErrorResponse, PaginationMeta, ErrorCode, Enums chung
│               ├── auth.types.ts              # [SETUP tạo rỗng] -> [AUTH sở hữu]
│               ├── vocabulary.types.ts        # [SETUP tạo rỗng] -> [VOCAB sở hữu]
│               ├── roadmaps.types.ts          # [SETUP tạo rỗng] -> [ROADMAPS sở hữu]
│               ├── practice.types.ts          # [SETUP tạo rỗng] -> [SRS_PRACTICE, PRACTICE_MODES sở hữu]
│               ├── ai.types.ts                # [SETUP tạo rỗng] -> [AI_GEN sở hữu]
│               ├── gamification.types.ts      # [SETUP tạo rỗng] -> [GAMIFICATION sở hữu]
│               └── admin.types.ts             # [SETUP tạo rỗng] -> [ADMIN sở hữu]
└── apps/
    ├── api/                                   # Workspace: @vocab/api (NestJS 11 + Prisma 6 + MySQL)
    │   ├── Dockerfile                         # [SETUP] Multi-stage build cho Docker Compose
    │   ├── package.json                       # [SETUP] Cài sẵn toàn bộ dependencies cho 7 module
    │   ├── tsconfig.json                      # [SETUP]
    │   ├── tsconfig.build.json                # [SETUP]
    │   ├── nest-cli.json                      # [SETUP]
    │   ├── eslint.config.mjs                  # [SETUP]
    │   ├── jest.config.ts                     # [SETUP] Hỗ trợ map @vocab/shared chạy offline
    │   ├── .env.example                       # [SETUP]
    │   ├── prisma/
    │   │   ├── schema.prisma                  # [SETUP] Đồng bộ 1-1 với website/database/schema.sql (16 bảng)
    │   │   └── seed.ts                        # [SETUP] Seed idempotent (ADMIN user, 2 roadmaps, decks, words, store_items)
    │   ├── src/
    │   │   ├── main.ts                        # [SETUP] Prefix /api/v1, CORS, cookie-parser, ValidationPipe, /uploads
    │   │   ├── app.module.ts                  # [SETUP] Đăng ký Config, Prisma, Common, EventEmitter, Health + 7 feature modules
    │   │   ├── database/
    │   │   │   ├── prisma.module.ts           # [SETUP] @Global() PrismaModule
    │   │   │   └── prisma.service.ts          # [SETUP] PrismaClient + OnModuleInit/OnModuleDestroy
    │   │   ├── common/
    │   │   │   ├── common.module.ts           # [SETUP] @Global() PassportModule, JwtModule.registerAsync, JwtStrategy
    │   │   │   ├── constants/
    │   │   │   │   └── auth.constants.ts      # [SETUP] IS_PUBLIC_KEY, REFRESH_COOKIE_NAME
    │   │   │   ├── decorators/
    │   │   │   │   ├── public.decorator.ts    # [SETUP] @Public()
    │   │   │   │   └── current-user.decorator.ts # [SETUP] @CurrentUser() -> CurrentUserPayload
    │   │   │   ├── guards/
    │   │   │   │   ├── jwt.strategy.ts        # [SETUP] Passport JWT Strategy (Bearer token)
    │   │   │   │   ├── jwt-auth.guard.ts      # [SETUP] Global APP_GUARD hỗ trợ @Public()
    │   │   │   │   └── admin.guard.ts         # [SETUP] Kiểm tra role === 'ADMIN' (403 Forbidden)
    │   │   │   ├── interceptors/
    │   │   │   │   └── response.interceptor.ts # [SETUP] Chuẩn hóa { success: true, data, meta? }
    │   │   │   ├── filters/
    │   │   │   │   └── http-exception.filter.ts # [SETUP] Chuẩn hóa { success: false, error: { code, message, details? } }
    │   │   │   ├── utils/
    │   │   │   │   └── pagination.util.ts     # [SETUP] Helper paginatedResponse(data, meta) & PaginationQueryDto
    │   │   │   └── types/
    │   │   │       └── jwt-payload.type.ts    # [SETUP] JwtPayload, CurrentUserPayload
    │   │   ├── events/
    │   │   │   └── practice.events.ts         # [SETUP] PRACTICE_COMPLETED_EVENT, PracticeCompletedEvent
    │   │   ├── health/
    │   │   │   ├── health.module.ts           # [SETUP]
    │   │   │   └── health.controller.ts       # [SETUP] @Public() GET /api/v1/health
    │   │   └── modules/
    │   │       ├── auth/auth.module.ts        # [SETUP tạo vỏ] -> [AUTH sở hữu thư mục]
    │   │       ├── vocabulary/vocabulary.module.ts # [SETUP tạo vỏ] -> [VOCAB sở hữu thư mục]
    │   │       ├── roadmaps/roadmaps.module.ts # [SETUP tạo vỏ] -> [ROADMAPS sở hữu thư mục]
    │   │       ├── practice/
    │   │       │   ├── practice.module.ts     # [SETUP tạo vỏ] -> [SRS_PRACTICE sở hữu]
    │   │       │   └── modes/.gitkeep         # [PRACTICE_MODES sở hữu]
    │   │       ├── ai-generator/ai-generator.module.ts # [SETUP tạo vỏ] -> [AI_GEN sở hữu thư mục]
    │   │       ├── gamification/gamification.module.ts # [SETUP tạo vỏ] -> [GAMIFICATION sở hữu thư mục]
    │   │       └── admin/admin.module.ts      # [SETUP tạo vỏ] -> [ADMIN sở hữu thư mục]
    │   └── test/
    │       ├── health.e2e-spec.ts             # [SETUP] Smoke test /api/v1/health, ResponseInterceptor, ExceptionFilter
    │       └── guards.spec.ts                 # [SETUP] Unit test JwtAuthGuard (@Public, 401), AdminGuard (403)
    └── web/                                   # Workspace: @vocab/web (Next.js 15 + React 19 + Tailwind v4)
        ├── Dockerfile                         # [SETUP] Multi-stage build cho Docker Compose
        ├── package.json                       # [SETUP] Cài sẵn toàn bộ dependencies cho 7 module
        ├── next.config.ts                     # [SETUP] transpilePackages: ['@vocab/shared'], images unoptimized/uploads
        ├── postcss.config.mjs                 # [SETUP] @tailwindcss/postcss
        ├── tsconfig.json                      # [SETUP] Path alias @/* -> ./src/*
        ├── eslint.config.mjs                  # [SETUP]
        ├── vitest.config.ts                   # [SETUP] jsdom + react plugin + alias @/*
        ├── .env.example                       # [SETUP]
        └── src/
            ├── app/
            │   ├── layout.tsx                 # [SETUP] Font Be Vietnam Pro + JetBrains Mono, anti-FOUC, Providers, Toaster
            │   ├── globals.css                # [SETUP] Tailwind v4 + Notebook theme variables (Light/Dark)
            │   ├── page.tsx                   # [SETUP] Chuyển hướng thông minh tới /home hoặc /login
            │   └── (dashboard)/
            │       └── layout.tsx             # [SETUP] Dashboard Shell (Sidebar + Header + Main Slot)
            ├── components/
            │   ├── providers/
            │   │   ├── app-providers.tsx      # [SETUP] QueryClientProvider + ThemeProvider + Toaster
            │   │   └── theme-provider.tsx     # [SETUP] Quản lý class .dark trên <html> + localStorage 'vocab-theme'
            │   ├── ui/                        # [SETUP] shadcn/ui base components
            │   │   ├── button.tsx
            │   │   ├── input.tsx
            │   │   ├── card.tsx
            │   │   ├── dialog.tsx
            │   │   ├── badge.tsx
            │   │   ├── tabs.tsx
            │   │   ├── select.tsx
            │   │   ├── skeleton.tsx
            │   │   └── index.ts
            │   └── layout/                    # [SETUP] Khung điều hướng dùng chung
            │       ├── nav-items.ts           # [SETUP] Danh sách menu chuẩn (không VIP/Quảng cáo)
            │       ├── layout-context.tsx     # [SETUP] Slot context để AUTH/DASHBOARD nạp dữ liệu sống vào Header/Sidebar
            │       ├── sidebar.tsx            # [SETUP] Desktop fixed sidebar + Mobile drawer
            │       ├── header.tsx             # [SETUP] Slot Countdown, Streak, Coins, ThemeToggle, UserMenu
            │       └── dashboard-shell.tsx    # [SETUP] Gộp Sidebar + Header + Main container
            ├── lib/
            │   ├── api-client.ts              # [SETUP] Fetch wrapper: Bearer token, credentials: include, single-flight 401 refresh
            │   ├── query-client.ts            # [SETUP] Factory & singleton QueryClient (staleTime, retry policy)
            │   ├── tts-player.ts              # [SETUP] Phát audio backend (/api/v1/tts hoặc /uploads/tts) + fallback Web Speech API
            │   └── utils.ts                   # [SETUP] cn(), getExamCountdown(), formatDisplayName(), clampTtsSpeed()
            └── __tests__/
                ├── setup.ts                   # [SETUP] @testing-library/jest-dom setup
                ├── utils.test.ts              # [SETUP] Unit test cn(), getExamCountdown(), formatDisplayName()
                ├── tts-player.test.ts         # [SETUP] Unit test ưu tiên backend & fallback speechSynthesis
                ├── api-client.test.ts         # [SETUP] Unit test Bearer header, 401 refresh retry 1 lần
                └── dashboard-shell.test.tsx   # [SETUP] Render Sidebar/Header, kiểm tra không có VIP/PRO, toggle theme
```

### 1.4 Quy ước chung bắt buộc cho toàn bộ các module sau

Các Architect và Developer của 9 module chức năng **bắt buộc tuân thủ** các quy ước dưới đây để đảm bảo đồng nhất 100%:

1. **Đặt tên Database & Prisma:**
   - Bảng MySQL: `snake_case`, số nhiều (`users`, `user_word_progress`, `ai_generation_jobs`).
   - Cột MySQL: `snake_case` (`display_name`, `next_review_at`, `is_system`).
   - Model Prisma: `PascalCase`, số ít (`User`, `UserWordProgress`, `AiGenerationJob`), field `camelCase` dùng `@map("...")`, bảng dùng `@@map("...")`.
   - Khóa chính: UUID v4 dạng `VARCHAR(36)` (`@id @default(uuid()) @db.VarChar(36)`), trừ bảng liên kết thuần `user_pinned_roadmaps` dùng khóa chính tổng hợp `(user_id, roadmap_id)`.
   - Múi giờ: mọi cột `DATETIME(3)` lưu theo **UTC**; cột ngày (`DATE`) lưu định dạng `YYYY-MM-DD`.
2. **Đặt tên API & Dữ liệu JSON:**
   - Global prefix: `/api/v1`.
   - URL dùng danh từ số nhiều, `kebab-case` (VD: `/api/v1/decks/:deckId/words/bulk`, `/api/v1/ai/generate-topic`).
   - Toàn bộ key JSON trong request body và response body dùng **`camelCase`** (`displayName`, `srsLevel`, `examTargetDate`).
   - Route mặc định được bảo vệ bởi `JwtAuthGuard` (đăng ký global `APP_GUARD`). Route công khai gắn `@Public()`. Route quản trị gắn `@UseGuards(AdminGuard)`.
3. **Định dạng Response & Lỗi thống nhất:**
   - Thành công: `{ "success": true, "data": <T>, "meta"?: PaginationMeta }`.
   - Lỗi: `{ "success": false, "error": { "code": "<ErrorCode>", "message": "<thông báo tiếng Việt>", "details"?: unknown } }`.
4. **Hợp đồng Token & Cookie:**
   - Access Token (JWT): truyền qua header `Authorization: Bearer <token>`, payload `{ sub: userId, email, role }`, hết hạn mặc định `15m`.
   - Refresh Token: truyền qua `HttpOnly` cookie tên `refresh_token` (`SameSite=Lax`, `Path=/api/v1/auth`, `Secure` khi `NODE_ENV=production`), lưu hash trong `refresh_tokens`, hết hạn mặc định `7d`.
5. **Tương thích Windows PowerShell:**
   - Không dùng lệnh phụ thuộc POSIX trong `package.json` (`rm -rf`, `export`, `&&` kiểu bash). Mọi script dùng Node/pnpm/concurrently để chạy trực tiếp trên Windows PowerShell 5.1+.
   - Hỗ trợ ghi đè cổng qua biến môi trường `PORT` (mặc định API `4000`, Web `3000`).

### 1.5 Bộ lệnh cài đặt, chạy và kiểm thử chuẩn trên Windows PowerShell

Thực thi tại thư mục `website/`:

```powershell
# 1. Cài đặt toàn bộ dependencies cho 3 workspace
Set-Location E:\TA\web\website
pnpm install

# 2. Tạo file .env từ mẫu (điền thông số MySQL80, JWT secrets, GEMINI_API_KEY)
Copy-Item .env.example .env
Copy-Item apps\api\.env.example apps\api\.env
Copy-Item apps\web\.env.example apps\web\.env

# 3. Kiểm tra dịch vụ MySQL 8.0 trên Windows (nếu chạy local không dùng Docker)
Get-Service MySQL80

# 4. Khởi tạo database (dùng Node + mysql2, không cần mysql.exe trong PATH), sinh Prisma Client, đồng bộ schema và seed
pnpm db:init
pnpm db:generate
pnpm db:push
pnpm db:seed

# 5. Chạy chế độ phát triển (song song API :4000 và Web :3000)
pnpm dev

# 6. Kiểm tra kiểu TypeScript, Lint và Build toàn monorepo
pnpm typecheck
pnpm lint
pnpm build

# 7. Chạy kiểm thử tự động (chạy offline hoàn toàn)
pnpm test
pnpm --filter @vocab/api test
pnpm --filter @vocab/web test
```

*(Tùy chọn chạy bằng Docker Desktop: `docker compose up -d --build` tại `website/`.)*

---

## 2. Data model (bảng, trường, quan hệ)

Toàn bộ lược đồ gồm **16 bảng vật lý** (tương ứng 15 nhóm thực thể trong `PROJECT.md`, tách `refresh_tokens` và `otp_codes` thành 2 bảng độc lập), dùng engine **`InnoDB`**, charset **`utf8mb4`**, collation **`utf8mb4_unicode_ci`**. Không có bất kỳ bảng hay cột nào liên quan đến VIP/PRO, thanh toán hay Affiliate.

### 2.1 Sơ đồ quan hệ thực thể (ERD)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ otp_codes : "receives"
    users ||--o{ folders : "owns"
    users ||--o{ decks : "owns"
    folders ||--o{ decks : "contains"
    roadmaps ||--o{ decks : "includes"
    decks ||--o{ words : "contains"
    users ||--o{ user_pinned_roadmaps : "pins"
    roadmaps ||--o{ user_pinned_roadmaps : "pinned_by"
    users ||--o{ user_word_progress : "tracks"
    words ||--o{ user_word_progress : "tracked_in"
    users ||--o{ practice_sessions : "runs"
    decks ||--o{ practice_sessions : "practiced_in"
    roadmaps ||--o{ practice_sessions : "practiced_in"
    practice_sessions ||--o{ practice_session_items : "records"
    words ||--o{ practice_session_items : "tested_in"
    users ||--o{ ai_generation_jobs : "triggers"
    decks ||--o{ ai_generation_jobs : "targets"
    users ||--o{ coin_transactions : "has_ledger"
    users ||--o{ daily_activity_logs : "logs"
    users ||--o{ user_store_items : "owns_items"
    store_items ||--o{ user_store_items : "purchased_as"
```

### 2.2 Chi tiết 16 bảng vật lý (`schema.sql` đồng bộ 1-1 với `schema.prisma`)

#### 1. `users` (Prisma: `User`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `email` | `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Email đã chuẩn hóa (`trim`, lowercase) |
| `password_hash` | `passwordHash` | `VARCHAR(255)` | `NULL` | Hash `bcryptjs` (nullable nếu tạo bằng OAuth/OTP) |
| `display_name` | `displayName` | `VARCHAR(100)` | `NOT NULL` | Tên hiển thị (2–60 ký tự trên UI) |
| `avatar_url` | `avatarUrl` | `VARCHAR(500)` | `NULL` | Đường dẫn ảnh đại diện (`/uploads/avatars/...` hoặc URL) |
| `active_wallpaper_url` | `activeWallpaperUrl` | `VARCHAR(500)` | `NULL` | Đường dẫn hình nền đang trang bị |
| `role` | `role` | `ENUM('USER','ADMIN')` | `NOT NULL DEFAULT 'USER'` | Vai trò hệ thống |
| `coin_balance` | `coinBalance` | `INT` | `NOT NULL DEFAULT 0` | Số xu hiện tại (cập nhật trong transaction) |
| `current_streak` | `currentStreak` | `INT` | `NOT NULL DEFAULT 0` | Chuỗi ngày học liên tiếp hiện tại |
| `longest_streak` | `longestStreak` | `INT` | `NOT NULL DEFAULT 0` | Chuỗi ngày học dài nhất |
| `last_study_date` | `lastStudyDate` | `DATE` | `NULL` | Ngày hoàn thành phiên học gần nhất |
| `exam_name` | `examName` | `VARCHAR(100)` | `NULL` | Tên kỳ thi mục tiêu (VD: `IELTS 7.5`) |
| `exam_target_date` | `examTargetDate` | `DATE` | `NULL` | Ngày thi mục tiêu (`YYYY-MM-DD`) |
| `reminder_time` | `reminderTime` | `VARCHAR(5)` | `NULL` | Giờ nhắc học (`HH:mm`), `NULL` khi tắt |
| `tts_voice` | `ttsVoice` | `VARCHAR(32)` | `NOT NULL DEFAULT 'Aria'` | Giọng đọc mặc định (`Aria`, `Andrew`, `Sonia`, `Ryan`) |
| `tts_speed` | `ttsSpeed` | `DOUBLE` | `NOT NULL DEFAULT 1.0` | Tốc độ đọc `0.75` – `2.0` |
| `theme` | `theme` | `ENUM('light','dark')` | `NOT NULL DEFAULT 'light'` | Giao diện Sáng / Tối |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm tạo |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE ...` | Thời điểm cập nhật |

#### 2. `refresh_tokens` (Prisma: `RefreshToken`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Chủ sở hữu phiên |
| `token_hash` | `tokenHash` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | SHA-256 hex của Refresh Token |
| `user_agent` | `userAgent` | `VARCHAR(255)` | `NULL` | Thông tin trình duyệt |
| `ip_address` | `ipAddress` | `VARCHAR(64)` | `NULL` | Địa chỉ IP đăng nhập |
| `expires_at` | `expiresAt` | `DATETIME(3)` | `NOT NULL` | Thời điểm hết hạn |
| `revoked_at` | `revokedAt` | `DATETIME(3)` | `NULL` | Thời điểm thu hồi (rotate/logout) |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm cấp |

- **Indexes:** `idx_refresh_tokens_user_id (user_id)`, `idx_refresh_tokens_expires_at (expires_at)`.

#### 3. `otp_codes` (Prisma: `OtpCode`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NULL`, FK → `users.id` `ON DELETE CASCADE` | Liên kết user nếu đã tồn tại |
| `email` | `email` | `VARCHAR(255)` | `NOT NULL` | Email nhận OTP |
| `code_hash` | `codeHash` | `VARCHAR(255)` | `NOT NULL` | Hash mã OTP 6 chữ số |
| `attempts` | `attempts` | `INT` | `NOT NULL DEFAULT 0` | Số lần nhập sai (tối đa 5) |
| `expires_at` | `expiresAt` | `DATETIME(3)` | `NOT NULL` | Hạn dùng (5 phút) |
| `used_at` | `usedAt` | `DATETIME(3)` | `NULL` | Đánh dấu đã sử dụng |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm gửi (dùng kiểm tra cooldown 60s) |

- **Indexes:** `idx_otp_codes_email_created (email, created_at)`, `idx_otp_codes_expires_at (expires_at)`.

#### 4. `folders` (Prisma: `Folder`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Chủ thư mục |
| `name` | `name` | `VARCHAR(120)` | `NOT NULL` | Tên thư mục |
| `icon` | `icon` | `VARCHAR(64)` | `NULL` | Tên icon Lucide / emoji |
| `color` | `color` | `VARCHAR(32)` | `NULL` | Mã màu nhãn |
| `sort_order` | `sortOrder` | `INT` | `NOT NULL DEFAULT 0` | Thứ tự sắp xếp |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Ngày tạo |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE ...` | Ngày sửa |

- **Indexes:** `idx_folders_user_sort (user_id, sort_order)`.

#### 5. `roadmaps` (Prisma: `Roadmap`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `slug` | `slug` | `VARCHAR(120)` | `NOT NULL`, `UNIQUE` | Đường dẫn định danh (VD: `ielts-essential-65`) |
| `title` | `title` | `VARCHAR(200)` | `NOT NULL` | Tiêu đề lộ trình |
| `description` | `description` | `TEXT` | `NULL` | Mô tả mục tiêu |
| `category` | `category` | `VARCHAR(64)` | `NOT NULL` | Nhóm (`IELTS`, `TOEIC`, `THPT`, `SAT`, `COMMUNICATION`...) |
| `level` | `level` | `VARCHAR(32)` | `NULL` | Trình độ (`A1`..`C2`, `Band 6.5+`...) |
| `cover_image` | `coverImage` | `VARCHAR(500)` | `NULL` | Ảnh bìa lộ trình |
| `is_published` | `isPublished` | `TINYINT(1)` | `NOT NULL DEFAULT 1` | Hiển thị cho người học |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Ngày tạo |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE ...` | Ngày sửa |

- **Indexes:** `idx_roadmaps_category_published (category, is_published)`.

#### 6. `decks` (Prisma: `Deck`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NULL`, FK → `users.id` `ON DELETE CASCADE` | Chủ sở hữu (`NULL` hoặc admin ID nếu là deck hệ thống) |
| `folder_id` | `folderId` | `VARCHAR(36)` | `NULL`, FK → `folders.id` `ON DELETE SET NULL` | Thư mục chứa deck |
| `roadmap_id` | `roadmapId` | `VARCHAR(36)` | `NULL`, FK → `roadmaps.id` `ON DELETE SET NULL` | Lộ trình chứa deck |
| `title` | `title` | `VARCHAR(200)` | `NOT NULL` | Tên bộ từ vựng |
| `description` | `description` | `TEXT` | `NULL` | Mô tả bộ từ |
| `cover_image` | `coverImage` | `VARCHAR(500)` | `NULL` | Ảnh bìa |
| `sort_order` | `sortOrder` | `INT` | `NOT NULL DEFAULT 0` | Thứ tự trong thư mục / lộ trình |
| `is_system` | `isSystem` | `TINYINT(1)` | `NOT NULL DEFAULT 0` | `1` nếu là bộ từ chuẩn của lộ trình (mở 100%, không khóa) |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Ngày tạo |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE ...` | Ngày sửa |

- **Indexes:** `idx_decks_user_folder_sort (user_id, folder_id, sort_order)`, `idx_decks_roadmap_sort (roadmap_id, sort_order)`.

#### 7. `words` (Prisma: `Word`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `deck_id` | `deckId` | `VARCHAR(36)` | `NOT NULL`, FK → `decks.id` `ON DELETE CASCADE` | Bộ từ chứa từ này |
| `term` | `term` | `VARCHAR(200)` | `NOT NULL` | Từ / cụm từ tiếng Anh |
| `ipa` | `ipa` | `VARCHAR(120)` | `NULL` | Phiên âm IPA (hỗ trợ đầy đủ Unicode `utf8mb4`) |
| `part_of_speech` | `partOfSpeech` | `VARCHAR(50)` | `NULL` | Từ loại (`noun`, `verb`, `adj`, `adv`, `phrase`...) |
| `meaning` | `meaning` | `VARCHAR(500)` | `NOT NULL` | Nghĩa tiếng Việt |
| `example_en` | `exampleEn` | `TEXT` | `NULL` | Câu ví dụ tiếng Anh |
| `example_vi` | `exampleVi` | `TEXT` | `NULL` | Dịch nghĩa câu ví dụ |
| `audio_url` | `audioUrl` | `VARCHAR(500)` | `NULL` | Đường dẫn MP3 cache (`/uploads/tts/...`) |
| `image_url` | `imageUrl` | `VARCHAR(500)` | `NULL` | Ảnh minh họa từ vựng |
| `note` | `note` | `TEXT` | `NULL` | Ghi chú cá nhân |
| `sort_order` | `sortOrder` | `INT` | `NOT NULL DEFAULT 0` | Thứ tự trong bộ từ |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Ngày tạo |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE ...` | Ngày sửa |

- **Indexes:** `idx_words_deck_sort (deck_id, sort_order)`, **`FULLTEXT INDEX ft_words_term_meaning (term, meaning)`** (`@@fulltext([term, meaning], map: "ft_words_term_meaning")` trong Prisma).

#### 8. `user_pinned_roadmaps` (Prisma: `UserPinnedRoadmap`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `user_id` | `userId` | `VARCHAR(36)` | `PK`, FK → `users.id` `ON DELETE CASCADE` | Người học |
| `roadmap_id` | `roadmapId` | `VARCHAR(36)` | `PK`, FK → `roadmaps.id` `ON DELETE CASCADE` | Lộ trình được ghim |
| `pinned_at` | `pinnedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm ghim |

- **Khóa chính tổng hợp:** `PRIMARY KEY (user_id, roadmap_id)`.

#### 9. `user_word_progress` (Prisma: `UserWordProgress`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Người học |
| `word_id` | `wordId` | `VARCHAR(36)` | `NOT NULL`, FK → `words.id` `ON DELETE CASCADE` | Từ vựng |
| `srs_level` | `srsLevel` | `TINYINT` | `NOT NULL DEFAULT 0`, `CHECK (srs_level BETWEEN 0 AND 5)` | Cấp độ SRS `0..5` |
| `mastery_status` | `masteryStatus` | `ENUM('UNLEARNED','LEARNING','MASTERED')` | `NOT NULL DEFAULT 'UNLEARNED'` | Trạng thái thuộc |
| `is_manual_mastered` | `isManualMastered` | `TINYINT(1)` | `NOT NULL DEFAULT 0` | Người dùng tự đánh dấu đã thuộc |
| `correct_count` | `correctCount` | `INT` | `NOT NULL DEFAULT 0` | Tổng số lần trả lời đúng |
| `wrong_count` | `wrongCount` | `INT` | `NOT NULL DEFAULT 0` | Tổng số lần trả lời sai |
| `last_reviewed_at` | `lastReviewedAt` | `DATETIME(3)` | `NULL` | Lần ôn gần nhất |
| `next_review_at` | `nextReviewAt` | `DATETIME(3)` | `NULL` | Thời điểm đến hạn ôn tiếp theo |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE ...` | Lần cập nhật gần nhất |

- **Constraints & Indexes:**
  - `UNIQUE uq_user_word_progress_user_word (user_id, word_id)`
  - `INDEX idx_user_word_progress_srs (user_id, next_review_at, srs_level)` (tối ưu truy vấn SRS đến hạn)
  - `INDEX idx_user_word_progress_mastery (user_id, mastery_status)`

#### 10. `practice_sessions` (Prisma: `PracticeSession`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Người học |
| `deck_id` | `deckId` | `VARCHAR(36)` | `NULL`, FK → `decks.id` `ON DELETE SET NULL` | Deck đang ôn (nếu luyện theo deck) |
| `roadmap_id` | `roadmapId` | `VARCHAR(36)` | `NULL`, FK → `roadmaps.id` `ON DELETE SET NULL` | Lộ trình đang ôn (nếu ôn theo lộ trình) |
| `mode` | `mode` | `ENUM('FLASHCARD','QUIZ','LISTENING','TYPING','MATCHING','MIXED_ARCADE')` | `NOT NULL` | Chế độ luyện tập |
| `total_words` | `totalWords` | `INT` | `NOT NULL DEFAULT 0` | Tổng số từ trong phiên |
| `correct_words` | `correctWords` | `INT` | `NOT NULL DEFAULT 0` | Số từ trả lời đúng |
| `accuracy_pct` | `accuracyPct` | `DOUBLE` | `NOT NULL DEFAULT 0` | Độ chính xác (`0.0` – `100.0`) |
| `duration_seconds` | `durationSeconds` | `INT` | `NOT NULL DEFAULT 0` | Thời lượng phiên (giây) |
| `coins_earned` | `coinsEarned` | `INT` | `NOT NULL DEFAULT 0` | Số xu nhận được sau phiên |
| `status` | `status` | `ENUM('IN_PROGRESS','COMPLETED','ABANDONED')` | `NOT NULL DEFAULT 'IN_PROGRESS'` | Trạng thái phiên |
| `config_json` | `configJson` | `JSON` | `NULL` | Bộ lọc phiên (trạng thái, số lượng, thứ tự, chiều thẻ) |
| `started_at` | `startedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm bắt đầu |
| `finished_at` | `finishedAt` | `DATETIME(3)` | `NULL` | Thời điểm hoàn tất |

- **Indexes:** `idx_practice_sessions_user_started (user_id, started_at)`, `idx_practice_sessions_user_status (user_id, status)`.

#### 11. `practice_session_items` (Prisma: `PracticeSessionItem`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `session_id` | `sessionId` | `VARCHAR(36)` | `NOT NULL`, FK → `practice_sessions.id` `ON DELETE CASCADE` | Phiên học |
| `word_id` | `wordId` | `VARCHAR(36)` | `NOT NULL`, FK → `words.id` `ON DELETE CASCADE` | Từ vựng được hỏi |
| `is_correct` | `isCorrect` | `TINYINT(1)` | `NOT NULL DEFAULT 0` | Kết quả đúng/sai |
| `user_answer` | `userAnswer` | `VARCHAR(500)` | `NULL` | Câu trả lời người dùng nhập/chọn |
| `response_time_ms` | `responseTimeMs` | `INT` | `NULL` | Thời gian phản hồi (ms) |
| `prev_srs_level` | `prevSrsLevel` | `TINYINT` | `NOT NULL DEFAULT 0` | Cấp SRS trước khi ôn |
| `new_srs_level` | `newSrsLevel` | `TINYINT` | `NOT NULL DEFAULT 0` | Cấp SRS sau khi ôn |

- **Indexes:** `idx_practice_session_items_session (session_id)`, `idx_practice_session_items_word (word_id)`.

#### 12. `ai_generation_jobs` (Prisma: `AiGenerationJob`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Người tạo job |
| `target_deck_id` | `targetDeckId` | `VARCHAR(36)` | `NULL`, FK → `decks.id` `ON DELETE SET NULL` | Deck dự kiến lưu |
| `mode` | `mode` | `ENUM('TOPIC','HIGHLIGHT','OCR_FILE')` | `NOT NULL` | Chế độ sinh từ |
| `input_payload` | `inputPayload` | `JSON` | `NOT NULL` | Prompt / đoạn văn / danh sách từ bôi đen |
| `source_file_path` | `sourceFilePath` | `VARCHAR(500)` | `NULL` | Đường dẫn tệp trong `uploads/ocr/` |
| `status` | `status` | `ENUM('PENDING','PROCESSING','COMPLETED','FAILED')` | `NOT NULL DEFAULT 'PENDING'` | Trạng thái xử lý |
| `result_words_json` | `resultWordsJson` | `JSON` | `NULL` | Mảng từ vựng Preview trả về từ Gemini |
| `error_message` | `errorMessage` | `TEXT` | `NULL` | Lý do lỗi nếu `FAILED` |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm tạo |
| `completed_at` | `completedAt` | `DATETIME(3)` | `NULL` | Thời điểm hoàn thành |

- **Indexes:** `idx_ai_jobs_user_created (user_id, created_at)`, `idx_ai_jobs_status (status)`.

#### 13. `coin_transactions` (Prisma: `CoinTransaction`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Chủ tài khoản xu |
| `amount` | `amount` | `INT` | `NOT NULL` | Biến động xu (dương: thưởng; âm: mua vật phẩm) |
| `reason` | `reason` | `ENUM('PRACTICE_REWARD','STREAK_BONUS','STORE_PURCHASE','ADMIN_ADJUST')` | `NOT NULL` | Lý do giao dịch |
| `reference_id` | `referenceId` | `VARCHAR(36)` | `NULL` | ID phiên học hoặc vật phẩm liên quan |
| `balance_after` | `balanceAfter` | `INT` | `NOT NULL` | Số dư xu ngay sau giao dịch |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm ghi sổ |

- **Indexes:** `idx_coin_transactions_user_created (user_id, created_at)`.

#### 14. `daily_activity_logs` (Prisma: `DailyActivityLog`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Người học |
| `activity_date` | `activityDate` | `DATE` | `NOT NULL` | Ngày học (`YYYY-MM-DD`) |
| `words_reviewed` | `wordsReviewed` | `INT` | `NOT NULL DEFAULT 0` | Tổng số từ đã ôn trong ngày |
| `sessions_completed` | `sessionsCompleted` | `INT` | `NOT NULL DEFAULT 0` | Tổng số phiên đã hoàn tất |
| `study_seconds` | `studySeconds` | `INT` | `NOT NULL DEFAULT 0` | Tổng thời gian học (giây) |
| `coins_earned` | `coinsEarned` | `INT` | `NOT NULL DEFAULT 0` | Tổng xu kiếm được trong ngày |

- **Constraints:** `UNIQUE uq_daily_activity_user_date (user_id, activity_date)`.

#### 15. `store_items` (Prisma: `StoreItem`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `type` | `type` | `ENUM('AVATAR','WALLPAPER','SPECIAL')` | `NOT NULL` | Loại vật phẩm |
| `name` | `name` | `VARCHAR(120)` | `NOT NULL` | Tên hiển thị |
| `description` | `description` | `VARCHAR(500)` | `NULL` | Mô tả truyền cảm hứng |
| `image_url` | `imageUrl` | `VARCHAR(500)` | `NOT NULL` | Đường dẫn ảnh hoặc asset tĩnh |
| `price_coins` | `priceCoins` | `INT` | `NOT NULL DEFAULT 0` | Giá đổi bằng xu học tập |
| `is_active` | `isActive` | `TINYINT(1)` | `NOT NULL DEFAULT 1` | Đang mở bán trong cửa hàng |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Ngày tạo |

- **Indexes:** `idx_store_items_type_active (type, is_active)`.

#### 16. `user_store_items` (Prisma: `UserStoreItem`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK` | UUID v4 |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `ON DELETE CASCADE` | Người sở hữu |
| `item_id` | `itemId` | `VARCHAR(36)` | `NOT NULL`, FK → `store_items.id` `ON DELETE CASCADE` | Vật phẩm đã đổi |
| `is_equipped` | `isEquipped` | `TINYINT(1)` | `NOT NULL DEFAULT 0` | Đang trang bị hay không |
| `purchased_at` | `purchasedAt` | `DATETIME(3)` | `NOT NULL DEFAULT CURRENT_TIMESTAMP(3)` | Thời điểm đổi xu |

- **Constraints:** `UNIQUE uq_user_store_items_user_item (user_id, item_id)`.

### 2.3 Dữ liệu Seed chuẩn (`prisma/seed.ts`, Idempotent)

Sử dụng UUID cố định (deterministic UUID) hoặc khóa duy nhất (`email`, `slug`, `id`) kết hợp `prisma.*.upsert()` để chạy lại `pnpm db:seed` bao nhiêu lần cũng không lỗi và không nhân bản:

1. **01 tài khoản cá nhân mặc định (`role: ADMIN`):**
   - Đọc `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` từ biến môi trường (có fallback dev-only khi chạy local, ghi rõ trong `.env.example`, tuyệt đối không hardcode mật khẩu thật cho production).
   - Mật khẩu băm bằng `bcryptjs` (`10` salt rounds); khởi tạo `coinBalance: 100`, `ttsVoice: 'Aria'`, `ttsSpeed: 1.0`, `theme: 'light'`.
2. **02 lộ trình học mẫu (`isPublished: true`, mở 100%):**
   - `ielts-academic-core` (*IELTS Academic Core Band 6.5+*, category `IELTS`, level `B2-C1`) gồm 02 bộ từ hệ thống (`isSystem: true`), mỗi bộ 5–6 từ đầy đủ `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`.
   - `toeic-office-essential` (*TOEIC Office & Business 750+*, category `TOEIC`, level `B1-B2`) gồm 02 bộ từ hệ thống (`isSystem: true`), mỗi bộ 5–6 từ đầy đủ thông tin song ngữ.
3. **01 thư mục cá nhân mẫu + 01 bộ từ cá nhân mẫu** cho tài khoản Admin để trang `/decks` có dữ liệu xem ngay.
4. **06 vật phẩm cửa hàng mẫu (`isActive: true`):**
   - 02 `AVATAR` (VD: *Cú Mèo Chăm Chỉ*, *Bút Máy Học Giả*),
   - 02 `WALLPAPER` (VD: *Bàn Học Đêm Mưa*, *Thư Viện Mục Tiêu Đại Học*),
   - 02 `SPECIAL` (VD: *Huy Hiệu Chuỗi 30 Ngày*, *Gói Nhãn Dán Vở Ghi Chép*).

---

## 3. API

### 3.1 Hợp đồng REST API dùng chung cho toàn dự án

- **Base URL:** `http://localhost:4000/api/v1` (cấu hình qua `NEXT_PUBLIC_API_URL`).
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <accessToken>` (các route không gắn `@Public()`).
- **Cookie:** `refresh_token` (`HttpOnly`, `SameSite=Lax`, gửi tự động với `credentials: 'include'`).

**Định dạng Response thành công:**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```
*(Trường `meta` chỉ xuất hiện ở các endpoint có phân trang.)*

**Định dạng Response lỗi:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Dữ liệu đầu vào không hợp lệ",
    "details": [
      { "field": "email", "message": "email must be an email" }
    ]
  }
}
```

**Bảng ánh xạ Mã lỗi chuẩn (`ErrorCode` trong `@vocab/shared`):**

| HTTP Status | `error.code` | Ngữ cảnh áp dụng |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Lỗi `ValidationPipe` (`class-validator`) |
| `400` | `BAD_REQUEST` | Tham số nghiệp vụ sai, định dạng tệp không hợp lệ |
| `401` | `UNAUTHORIZED` | Thiếu/sai Bearer token hoặc sai thông tin đăng nhập |
| `401` | `TOKEN_EXPIRED` | Access/Refresh token đã hết hạn |
| `403` | `FORBIDDEN` | Không có quyền `ADMIN` hoặc truy cập tài nguyên người khác |
| `404` | `NOT_FOUND` | Không tìm thấy bản ghi |
| `409` | `CONFLICT` | Trùng email, trùng slug, đã sở hữu vật phẩm |
| `422` | `UNPROCESSABLE_ENTITY` | Không đủ xu, không thể xử lý ngữ nghĩa |
| `429` | `TOO_MANY_REQUESTS` | Cooldown OTP hoặc giới hạn tần suất |
| `503` | `SERVICE_UNAVAILABLE` | Chưa cấu hình `GOOGLE_CLIENT_ID`/`GEMINI_API_KEY` hoặc DB tạm gián đoạn |
| `500` | `INTERNAL_ERROR` | Lỗi hệ thống không mong muốn |

### 3.2 Endpoint do module SETUP cung cấp

#### 1. `GET /api/v1/health`
- **Guard:** `@Public()` (không yêu cầu đăng nhập).
- **Mục đích:** Kiểm tra trạng thái hoạt động của API và kết nối MySQL (phục vụ Docker healthcheck và smoke test).
- **Request:** Không có body/params.
- **Response `200 OK` (DB kết nối bình thường):**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "personal-vocab-api",
    "version": "1.0.0",
    "database": "up",
    "uptimeSeconds": 42,
    "timestamp": "2026-12-08T13:20:00.000Z"
  }
}
```
- **Response `503 Service Unavailable` (khi `SELECT 1` thất bại):**
```json
{
  "success": false,
  "error": {
    "code": "SERVICE_UNAVAILABLE",
    "message": "Không thể kết nối cơ sở dữ liệu MySQL",
    "details": { "database": "down" }
  }
}
```

#### 2. `GET /uploads/*` (Static File Serving)
- **Guard:** Public static middleware (`@nestjs/serve-static` hoặc `useStaticAssets` trong `main.ts`, loại trừ prefix `/api/v1`).
- **Mục đích:** Phục vụ file cục bộ từ `website/uploads/` (`tts/*.mp3`, `avatars/*`, `wallpapers/*`, `ocr/*`).
- **Mã lỗi:** `404 Not Found` khi tệp không tồn tại.

---

## 4. Luồng xử lý chính

### 4.1 Pipeline xử lý Request trên Backend (`apps/api`)

```mermaid
sequenceDiagram
    participant C as Client (Web)
    participant M as Express Middleware (CORS, CookieParser)
    participant G as Global JwtAuthGuard (+ AdminGuard)
    participant P as Global ValidationPipe
    participant Ctrl as Feature Controller
    participant Int as ResponseInterceptor
    participant Flt as HttpExceptionFilter

    C->>M: HTTP Request (/api/v1/...)
    M->>G: Kiểm tra @Public() -> Verify Bearer JWT
    alt Thiếu/sai token hoặc không đủ quyền
        G-->>Flt: UnauthorizedException (401) / ForbiddenException (403)
        Flt-->>C: { success: false, error: { code, message } }
    else Hợp lệ (gắn request.user)
        G->>P: whitelist: true, forbidNonWhitelisted: true, transform: true
        alt DTO lỗi validate
            P-->>Flt: BadRequestException (400 + field errors)
            Flt-->>C: { success: false, error: { code: "VALIDATION_ERROR", ... } }
        else Hợp lệ
            P->>Ctrl: Thực thi nghiệp vụ (Prisma / EventEmitter2)
            Ctrl->>Int: Trả dữ liệu hoặc paginatedResponse(data, meta)
            Int-->>C: { success: true, data, meta? }
        end
    end
```

### 4.2 Luồng gọi API & Tự động làm mới Token ở Frontend (`lib/api-client.ts`)

1. Mọi request gọi qua `apiClient.get/post/patch/delete` tự động nối `NEXT_PUBLIC_API_URL`, gắn `credentials: 'include'` và header `Authorization: Bearer <token>` (lấy từ auth adapter do `AUTH` đăng ký qua `configureApiAuth()`, mặc định không lỗi khi chưa đăng ký).
2. Khi server trả `401`:
   - Nếu request đang gọi đã là `/auth/refresh` hoặc đã từng retry (`_retried = true`), dừng ngay, gọi callback `onUnauthorized()` và ném lỗi `ApiClientError` — **tuyệt đối không lặp vô hạn**.
   - Nếu nhiều request cùng trả `401` đồng thời, dùng cơ chế **single-flight promise (`refreshPromise`)** chỉ gọi `POST /api/v1/auth/refresh` **đúng 1 lần**, cập nhật access token mới qua `setAccessToken()`, rồi phát lại toàn bộ request đang chờ với token mới.
   - Nếu `/auth/refresh` trả lỗi, xóa phiên hiện tại và gọi `onUnauthorized()`.

### 4.3 Luồng phát âm TTS có Fallback Offline (`lib/tts-player.ts`)

1. Nhận yêu cầu `speakWord({ term, audioUrl?, voice?, speed? })` (chuẩn hóa `speed` vào `[0.75, 2.0]`).
2. Dừng audio hoặc giọng đọc trước đó (nếu đang phát) để tránh chồng tiếng.
3. **Ưu tiên 1 (Backend / Cache MP3):** Nếu có `audioUrl` hoặc gọi được endpoint TTS backend (`/api/v1/vocabulary/tts?term=...&voice=...&speed=...`), tạo `HTMLAudioElement`, gán `playbackRate = speed` và gọi `.play()`.
4. **Fallback (Web Speech API):** Nếu `fetch` lỗi mạng, backend chưa có endpoint TTS, hoặc `audio.play()` thất bại, tự động chuyển sang `window.speechSynthesis` với `SpeechSynthesisUtterance(term)`, `lang = (voice === 'Sonia' || voice === 'Ryan') ? 'en-GB' : 'en-US'`, `rate = speed`. Bắt mọi exception để **không bao giờ phát sinh Unhandled Promise Rejection**.

### 4.4 Luồng Giao diện Notebook & Chuyển đổi Light/Dark Mode

1. `app/layout.tsx` chèn inline script đồng bộ siêu gọn trong `<head>` đọc `localStorage.getItem('vocab-theme')`, áp dụng ngay class `.dark` lên `<html>` trước khi trình duyệt vẽ frame đầu (chống nháy sáng FOUC và không lỗi hydration nhờ `suppressHydrationWarning`).
2. `ThemeProvider` cung cấp `useTheme()` (`theme`, `setTheme`, `toggleTheme`) và phát sự kiện đồng bộ để `AUTH`'s `theme.store.ts` dễ dàng đồng bộ hai chiều với `PATCH /api/v1/users/me`.
3. `app/page.tsx` kiểm tra trạng thái phiên và chuyển hướng sang `/home` (giai đoạn `SETUP`, mặc định redirect `/home` để dễ mở khung Dashboard; khi `AUTH` gắn guard phía client, người chưa đăng nhập tự chuyển về `/login`).

### 4.5 Luồng Khởi tạo Cơ sở dữ liệu & Seed trên Windows

1. `pnpm db:init` chạy `database/init-db.mjs`: đọc `DATABASE_URL` từ `apps/api/.env`, dùng driver `mysql2` kết nối trực tiếp tới MySQL Server (`localhost:3306`) thực thi `CREATE DATABASE IF NOT EXISTS <db_name> CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;` — giúp máy Windows chạy trơn tru dù chưa thêm `mysql.exe` vào `PATH`.
2. `pnpm db:generate` sinh Prisma Client từ `apps/api/prisma/schema.prisma`.
3. `pnpm db:push` đẩy toàn bộ 16 bảng và index lên MySQL 8.0.
4. `pnpm db:seed` chạy `tsx prisma/seed.ts` nạp dữ liệu mẫu idempotent bằng `upsert`.

### 4.6 Hợp đồng Event Bus nội bộ (`practice.events.ts`)

- Định nghĩa sẵn tại `apps/api/src/events/practice.events.ts`:
  - Tên sự kiện: `PRACTICE_COMPLETED_EVENT = 'practice.completed'`.
  - Payload `PracticeCompletedEvent`: `{ userId, sessionId, mode, wordsReviewed, correctWords, durationSeconds, baseCoins, completedAt }`.
  - Kết quả trả về từ listener `PracticeCompletedRewardResult`: `{ coinsEarned, streakBonusCoins, newCoinBalance, currentStreak, longestStreak }`.
- Khi `SRS_PRACTICE` kết thúc phiên học, gọi `eventEmitter.emitAsync(PRACTICE_COMPLETED_EVENT, payload)` để `GAMIFICATION` xử lý cộng xu + streak đồng bộ và trả kết quả ngay cho response `finish`.

---

## 5. Danh sách file sẽ tạo/sửa

*(Đường dẫn tương đối tính từ thư mục `website/`. Tất cả đều là **tạo mới** vì `website/` hiện đang trống.)*

### 5.1 Root Monorepo, Môi trường & Lưu trữ
- `package.json`
- `pnpm-workspace.yaml`
- `tsconfig.base.json`
- `docker-compose.yml`
- `.env.example`
- `.gitignore`
- `uploads/tts/.gitkeep`
- `uploads/avatars/.gitkeep`
- `uploads/wallpapers/.gitkeep`
- `uploads/ocr/.gitkeep`

### 5.2 Database & Seed
- `database/schema.sql`
- `database/init-db.mjs`
- `database/seeds/seed-data.json`

### 5.3 Shared Package (`packages/shared`)
- `packages/shared/package.json`
- `packages/shared/tsconfig.json`
- `packages/shared/src/index.ts`
- `packages/shared/src/modules/common.types.ts`
- `packages/shared/src/modules/auth.types.ts` *(placeholder rỗng có export rỗng `export {};` để biên dịch sạch)*
- `packages/shared/src/modules/vocabulary.types.ts` *(placeholder)*
- `packages/shared/src/modules/roadmaps.types.ts` *(placeholder)*
- `packages/shared/src/modules/practice.types.ts` *(placeholder)*
- `packages/shared/src/modules/ai.types.ts` *(placeholder)*
- `packages/shared/src/modules/gamification.types.ts` *(placeholder)*
- `packages/shared/src/modules/admin.types.ts` *(placeholder)*

### 5.4 Backend NestJS (`apps/api`)
- `apps/api/Dockerfile`
- `apps/api/package.json`
- `apps/api/tsconfig.json`
- `apps/api/tsconfig.build.json`
- `apps/api/nest-cli.json`
- `apps/api/eslint.config.mjs`
- `apps/api/jest.config.ts`
- `apps/api/.env.example`
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/seed.ts`
- `apps/api/src/main.ts`
- `apps/api/src/app.module.ts`
- `apps/api/src/database/prisma.module.ts`
- `apps/api/src/database/prisma.service.ts`
- `apps/api/src/common/common.module.ts`
- `apps/api/src/common/constants/auth.constants.ts`
- `apps/api/src/common/types/jwt-payload.type.ts`
- `apps/api/src/common/decorators/public.decorator.ts`
- `apps/api/src/common/decorators/current-user.decorator.ts`
- `apps/api/src/common/guards/jwt.strategy.ts`
- `apps/api/src/common/guards/jwt-auth.guard.ts`
- `apps/api/src/common/guards/admin.guard.ts`
- `apps/api/src/common/interceptors/response.interceptor.ts`
- `apps/api/src/common/filters/http-exception.filter.ts`
- `apps/api/src/common/utils/pagination.util.ts`
- `apps/api/src/events/practice.events.ts`
- `apps/api/src/health/health.module.ts`
- `apps/api/src/health/health.controller.ts`
- `apps/api/src/modules/auth/auth.module.ts` *(shell module rỗng)*
- `apps/api/src/modules/vocabulary/vocabulary.module.ts` *(shell module rỗng)*
- `apps/api/src/modules/roadmaps/roadmaps.module.ts` *(shell module rỗng)*
- `apps/api/src/modules/practice/practice.module.ts` *(shell module rỗng)*
- `apps/api/src/modules/practice/modes/.gitkeep`
- `apps/api/src/modules/ai-generator/ai-generator.module.ts` *(shell module rỗng)*
- `apps/api/src/modules/gamification/gamification.module.ts` *(shell module rỗng)*
- `apps/api/src/modules/admin/admin.module.ts` *(shell module rỗng)*
- `apps/api/test/health.e2e-spec.ts`
- `apps/api/test/guards.spec.ts`

### 5.5 Frontend Next.js (`apps/web`)
- `apps/web/Dockerfile`
- `apps/web/package.json`
- `apps/web/next.config.ts`
- `apps/web/postcss.config.mjs`
- `apps/web/tsconfig.json`
- `apps/web/eslint.config.mjs`
- `apps/web/vitest.config.ts`
- `apps/web/.env.example`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/globals.css`
- `apps/web/src/app/page.tsx`
- `apps/web/src/app/(dashboard)/layout.tsx`
- `apps/web/src/components/providers/app-providers.tsx`
- `apps/web/src/components/providers/theme-provider.tsx`
- `apps/web/src/components/ui/button.tsx`
- `apps/web/src/components/ui/input.tsx`
- `apps/web/src/components/ui/card.tsx`
- `apps/web/src/components/ui/dialog.tsx`
- `apps/web/src/components/ui/badge.tsx`
- `apps/web/src/components/ui/tabs.tsx`
- `apps/web/src/components/ui/select.tsx`
- `apps/web/src/components/ui/skeleton.tsx`
- `apps/web/src/components/ui/index.ts`
- `apps/web/src/components/layout/nav-items.ts`
- `apps/web/src/components/layout/layout-context.tsx`
- `apps/web/src/components/layout/sidebar.tsx`
- `apps/web/src/components/layout/header.tsx`
- `apps/web/src/components/layout/dashboard-shell.tsx`
- `apps/web/src/lib/api-client.ts`
- `apps/web/src/lib/query-client.ts`
- `apps/web/src/lib/tts-player.ts`
- `apps/web/src/lib/utils.ts`
- `apps/web/src/__tests__/setup.ts`
- `apps/web/src/__tests__/utils.test.ts`
- `apps/web/src/__tests__/tts-player.test.ts`
- `apps/web/src/__tests__/api-client.test.ts`
- `apps/web/src/__tests__/dashboard-shell.test.tsx`

---

## 6. Thay đổi file chung

Vì `SETUP` là module khởi tạo gốc, toàn bộ các tệp dùng chung được dựng hoàn chỉnh **một lần duy nhất** tại đây để 9 module sau hầu như **không cần sửa file chung**:

| File chung | Cách `SETUP` thiết kế để tránh xung đột cho module sau |
| :--- | :--- |
| `apps/api/prisma/schema.prisma` & `database/schema.sql` | Định nghĩa đầy đủ **16 bảng, khóa ngoại, enum, index** ngay từ `SETUP`. Các module sau không cần sửa schema DB. |
| `apps/api/src/app.module.ts` | Import sẵn `ConfigModule`, `PrismaModule`, `CommonModule`, `EventEmitterModule.forRoot()`, `HealthModule` và **đủ 7 module chức năng** (`AuthModule`, `VocabularyModule`, `RoadmapsModule`, `PracticeModule`, `AiGeneratorModule`, `GamificationModule`, `AdminModule`). Các module sau chỉ sửa nội bộ thư mục `src/modules/<tên-module>/`. |
| `apps/api/package.json` & `apps/web/package.json` | Cài sẵn toàn bộ thư viện lõi cho cả 7 module (`bcryptjs`, `passport-jwt`, `@google/genai`, `google-auth-library`, `nodemailer`, `pdf-parse`, `mammoth`, `msedge-tts`, `multer`, `@tanstack/react-query`, `zustand`, `react-hook-form`, `zod`, `framer-motion`, `@radix-ui/*`, `lucide-react`, `sonner`). Các module sau không cần sửa `package.json`. |
| `packages/shared/src/index.ts` | Re-export sẵn `common.types.ts` và 7 file `*.types.ts` riêng theo module. Mỗi module sau chỉ sửa đúng file `<module>.types.ts` của mình. |
| `apps/web/src/components/layout/nav-items.ts` | Khai báo sẵn đầy đủ 9 mục menu (`/home`, `/roadmaps`, `/decks`, `/words`, `/practice`, `/ai`, `/store`, `/settings`, `/admin` chỉ hiện khi `role === 'ADMIN'`). Các module sau không cần sửa menu. |
| `apps/web/src/components/layout/layout-context.tsx` & `header.tsx` | Cung cấp `LayoutStatusProvider` / hook cho phép `AUTH` và `DASHBOARD` bơm dữ liệu sống (`user`, `examName`, `examTargetDate`, `currentStreak`, `coinBalance`, `onLogout`) vào Header/Sidebar mà không phá vỡ cấu trúc khung. |
| `apps/web/src/lib/api-client.ts` | Cung cấp `configureApiAuth({ getAccessToken, setAccessToken, onUnauthorized })` để `AUTH` kết nối `auth.store.ts` tại thời điểm khởi động mà `SETUP` không cần import `stores/auth.store.ts`. |

> **Lưu ý song song với `AUTH`:** `SETUP` **không** tạo `apps/web/src/app/(auth)/login/page.tsx`, `apps/web/src/app/(dashboard)/settings/page.tsx`, hay bất kỳ file nào trong `apps/web/src/stores/` và `apps/web/src/features/` để tránh mọi khả năng xung đột file với module `AUTH`.

---

## 7. Task BACKEND và task FRONTEND

### 7.1 Task BACKEND (Owner: Backend Developer)

1. **BE-01 — Khởi tạo Monorepo, Môi trường, Docker & Thư mục `uploads/` (SETUP-01):**
   - Tạo `website/package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `.env.example`, `docker-compose.yml` (3 services `mysql:8.0`, `api`, `web` có healthcheck), `apps/api/Dockerfile`, `uploads/{tts,avatars,wallpapers,ocr}/.gitkeep`.
   - Cấu hình root scripts chạy chuẩn trên Windows PowerShell (`concurrently` cho `dev`, `pnpm -r` cho `typecheck`/`lint`/`build`/`test`, `db:init`/`db:generate`/`db:push`/`db:seed`).
2. **BE-02 — Gói `@vocab/shared` (SETUP-04):**
   - Khởi tạo `packages/shared` với `common.types.ts` (`ApiResponse<T>`, `ApiErrorResponse`, `PaginationMeta`, `ErrorCode`, `UserRole`, `ThemeMode`, `MasteryStatus`, `PracticeMode`, `AiJobMode`, `AiJobStatus`, `CoinTransactionReason`, `StoreItemType`, `TtsVoice`, `TTS_VOICES`) và 7 file placeholder `*.types.ts`, re-export qua `src/index.ts`.
3. **BE-03 — Database MySQL 8.0+ DDL, Prisma Schema & Seed Idempotent (SETUP-02, SETUP-03):**
   - Viết `database/schema.sql` đủ 16 bảng (`InnoDB`, `utf8mb4_unicode_ci`, đầy đủ `FULLTEXT INDEX`, composite index SRS, unique constraints, không có bảng thương mại hóa).
   - Viết `database/init-db.mjs` tạo database bằng `mysql2` từ `DATABASE_URL`.
   - Viết `apps/api/prisma/schema.prisma` đồng bộ 1-1 với `schema.sql`.
   - Viết `database/seeds/seed-data.json` và `apps/api/prisma/seed.ts` nạp 1 tài khoản `ADMIN` (đọc từ `.env`, hash `bcryptjs`), 2 lộ trình học mở 100% kèm decks/words, 1 thư mục cá nhân mẫu, và 6 vật phẩm cửa hàng (đủ 3 loại), chạy lặp lại an toàn bằng `upsert`.
4. **BE-04 — Khung NestJS 11, Common Infrastructure, Events & 7 Shell Modules (SETUP-05, SETUP-06):**
   - Tạo `apps/api/package.json` cài sẵn toàn bộ dependencies cho 7 module, `tsconfig*.json`, `nest-cli.json`, `eslint.config.mjs`, `jest.config.ts`, `.env.example`.
   - Cài đặt `PrismaModule`/`PrismaService`, `CommonModule` (`PassportModule`, `JwtModule.registerAsync`, `JwtStrategy`), `JwtAuthGuard` (global `APP_GUARD` hỗ trợ `@Public()`), `AdminGuard`, `@CurrentUser()`, `ResponseInterceptor`, `HttpExceptionFilter`, `pagination.util.ts`.
   - Cài đặt `src/events/practice.events.ts`, `src/health/` (`GET /api/v1/health` kiểm tra DB `SELECT 1`), `src/main.ts` (`/api/v1`, CORS `credentials: true`, `cookie-parser`, `ValidationPipe`, static `/uploads/*` từ `website/uploads`).
   - Tạo 7 shell module rỗng trong `src/modules/` và đăng ký sẵn trong `src/app.module.ts`.
5. **BE-05 — Kiểm thử Backend Offline (SETUP-10):**
   - Viết `test/health.e2e-spec.ts` (Supertest kiểm tra `GET /api/v1/health`, chuẩn response `{ success: true, data }`, chuẩn lỗi `{ success: false, error }` khi route 404 hoặc validation fail) và `test/guards.spec.ts` (unit test `JwtAuthGuard` 401/`@Public()`, `AdminGuard` 403/pass).

### 7.2 Task FRONTEND (Owner: Frontend Developer)

1. **FE-01 — Khởi tạo Next.js 15, Tailwind v4 & Chủ đề Notebook Light/Dark (SETUP-07):**
   - Tạo `apps/web/package.json` (cài sẵn toàn bộ dependencies cho các module sau), `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `Dockerfile`, `.env.example`.
   - Thiết kế `src/app/globals.css` với bảng màu giấy ghi chép ấm dịu ở Light mode và màu tối dễ chịu ở Dark mode, hỗ trợ đầy đủ tiếng Việt & IPA (`Be Vietnam Pro`, `JetBrains Mono`).
   - Xây dựng `ThemeProvider` + `AppProviders` (`QueryClientProvider`, `ThemeProvider`, `Toaster`) + `src/app/layout.tsx` (kèm inline script chống nháy theme) + `src/app/page.tsx`.
2. **FE-02 — Bộ UI nền shadcn/ui (`components/ui/`) (SETUP-07):**
   - Tạo 8 component nền chuẩn hóa theo chủ đề Notebook (Light/Dark): `Button`, `Input`, `Card`, `Dialog`, `Badge`, `Tabs`, `Select`, `Skeleton`, xuất tập trung qua `components/ui/index.ts`.
3. **FE-03 — Trang khung Dashboard responsive (`components/layout/` & `(dashboard)/layout.tsx`) (SETUP-08):**
   - Tạo `nav-items.ts` (đầy đủ 9 route, ẩn `/admin` khi không phải `ADMIN`, tuyệt đối không có mục VIP/Bảng giá/Quảng cáo).
   - Tạo `layout-context.tsx`, `sidebar.tsx` (cố định trên desktop `>= 1024px`, drawer có nút mở trên mobile `< 768px`, highlight route active), `header.tsx` (slot đếm ngược ngày thi, Streak, Xu, nút chuyển Light/Dark, menu người dùng), `dashboard-shell.tsx` và gắn vào `src/app/(dashboard)/layout.tsx`.
4. **FE-04 — Thư viện nền Frontend (`src/lib/`) (SETUP-09):**
   - `lib/api-client.ts`: HTTP client gửi `Authorization: Bearer` + `credentials: 'include'`, chuẩn hóa bóc `ApiResponse<T>` / ném `ApiClientError`, xử lý `401` single-flight refresh token tối đa 1 lần.
   - `lib/query-client.ts`: Cấu hình TanStack Query (`staleTime: 30_000`, không retry với lỗi 4xx).
   - `lib/tts-player.ts`: Phát âm ưu tiên backend audio/URL cache với tốc độ `0.75x – 2.0x`, tự động fallback `window.speechSynthesis` khi lỗi mạng/offline mà không ném unhandled rejection.
   - `lib/utils.ts`: `cn()`, `getExamCountdown(targetDate, now?)`, `formatDisplayName(displayName, email)`, `clampTtsSpeed(speed)`.
5. **FE-05 — Kiểm thử Frontend Offline (SETUP-10):**
   - Viết bộ test Vitest + React Testing Library trong `src/__tests__/`: `utils.test.ts`, `tts-player.test.ts`, `api-client.test.ts`, `dashboard-shell.test.tsx`.

---

## 8. Cách test

Toàn bộ kiểm thử phải chạy được **trên Windows PowerShell** và **hoàn toàn offline** (không gọi Internet, Gemini API hay Edge TTS thật):

### 8.1 Kiểm tra tĩnh & Build toàn Monorepo
Chạy tại `website/`:
```powershell
pnpm install
pnpm typecheck
pnpm lint
pnpm build
```
- **Tiêu chí đạt:** Cả 4 lệnh thoát mã `0`; `@vocab/shared`, `@vocab/api`, `@vocab/web` biên dịch sạch lỗi.

### 8.2 Kiểm tra Database & Seed Idempotency (MySQL 8.0 local)
```powershell
pnpm db:init
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm db:seed   # Chạy lần 2 kiểm tra idempotent
```
- **Tiêu chí đạt:**
  - Tạo đủ 16 bảng trong MySQL `InnoDB` / `utf8mb4_unicode_ci`.
  - Xác nhận tồn tại `FULLTEXT INDEX` trên `words(term, meaning)`, composite index `user_word_progress(user_id, next_review_at, srs_level)`, unique constraints trên `user_word_progress`, `daily_activity_logs`, `user_store_items`, composite PK trên `user_pinned_roadmaps`.
  - `pnpm db:seed` lần 2 thành công không báo lỗi trùng khóa, số lượng user/roadmap/deck/word/store_item không bị nhân đôi.

### 8.3 Kiểm thử tự động Unit & Integration (`pnpm test`)
- **Backend (`pnpm --filter @vocab/api test`):**
  - `guards.spec.ts`:
    - Route có `@Public()` đi qua `JwtAuthGuard` không cần header.
    - Route bảo vệ thiếu token hoặc token sai chữ ký trả `401 Unauthorized`.
    - `AdminGuard` cho qua khi `role = 'ADMIN'`, trả `403 Forbidden` khi `role = 'USER'`.
  - `health.e2e-spec.ts` (mock `PrismaService.$queryRaw` để chạy offline không phụ thuộc DB):
    - `GET /api/v1/health` trả `200` với `{ success: true, data: { status: 'ok', database: 'up', ... } }`.
    - Khi DB lỗi trả `503` với `{ success: false, error: { code: 'SERVICE_UNAVAILABLE', ... } }`.
    - Route không tồn tại trả `404` đúng định dạng `{ success: false, error: { code: 'NOT_FOUND', message: ... } }`.
- **Frontend (`pnpm --filter @vocab/web test`):**
  - `utils.test.ts`: `cn()` gộp class Tailwind đúng; `getExamCountdown()` xử lý đúng ngày tương lai, hôm nay (`0`), đã qua (trạng thái `passed`), và `null`; `formatDisplayName()` không bao giờ trả `undefined`/`null`.
  - `tts-player.test.ts`: khi `Audio.play()` reject hoặc lỗi mạng, tự động fallback sang `window.speechSynthesis.speak()` với `rate` nằm trong `[0.75, 2.0]` và resolve an toàn.
  - `api-client.test.ts`: tự gắn header `Authorization: Bearer ...` và `credentials: 'include'`; khi nhận `401` gọi `/auth/refresh` đúng 1 lần rồi phát lại request gốc; nếu refresh trả `401` thì dừng hẳn và gọi `onUnauthorized`.
  - `dashboard-shell.test.tsx`: render Sidebar & Header đủ các mục điều hướng, xác nhận không chứa từ khóa `VIP`/`PRO`/`Thanh toán`, toggle Light/Dark cập nhật class `.dark`.

### 8.4 Smoke test chạy thực tế trên cổng ngẫu nhiên
- Khi chạy thử server API hoặc Web để kiểm tra HTTP sống (`/api/v1/health`, `/uploads/`), truyền biến môi trường `PORT` ngẫu nhiên còn trống (VD: `4123`, `3123`) và **tắt tiến trình server ngay sau khi kiểm tra xong**.

---

## 9. Rủi ro và giả định

### 9.1 Rủi ro & Biện pháp giảm thiểu

| Rủi ro | Mức độ | Biện pháp giảm thiểu trong thiết kế |
| :--- | :--- | :--- |
| **Xung đột file khi nhiều dev chạy song song** (`package.json`, `app.module.ts`, `schema.prisma`, `shared/index.ts`) | Cao | `SETUP` dựng hoàn chỉnh toàn bộ 16 bảng, cài sẵn tất cả thư viện cốt lõi, đăng ký sẵn 7 shell module và 7 file type rỗng. Module sau chỉ chạm đúng thư mục của mình. |
| **Lệnh `mysql` CLI không có trong Windows `PATH`** (đã ghi nhận trên môi trường hiện tại) | Trung bình | Tạo `database/init-db.mjs` dùng `mysql2` + dùng Prisma CLI (`pnpm db:push`) thay vì phụ thuộc `mysql.exe` trong `PATH`. |
| **Xung đột module format CJS (NestJS) vs ESM (Next.js) cho `@vocab/shared`** | Trung bình | `@vocab/shared` biên dịch ra `dist/` (CommonJS + `.d.ts`), Next.js bật `transpilePackages: ['@vocab/shared']`, Jest map thẳng `@vocab/shared` sang `src/index.ts`. |
| **Prisma `Decimal` trả về object thay vì `number` khi serialize JSON** | Thấp | Dùng `DOUBLE` (`Float` trong Prisma) cho `tts_speed` và `accuracy_pct`, kết hợp validate nghiêm ngặt khoảng giá trị tại DTO/Zod. |
| **Vòng lặp vô hạn khi `401` refresh token thất bại ở FE** | Cao | `api-client.ts` dùng cờ `_retried` + single-flight `refreshPromise` và bỏ qua retry nếu chính URL `/auth/refresh` trả `401`. |
| **Hydration mismatch với Light/Dark mode trên Next.js 15** | Thấp | Dùng inline script khởi tạo class `.dark` trong `<head>` + `suppressHydrationWarning` trên thẻ `<html>`. |

### 9.2 Giả định

1. **Khóa chính UUID `VARCHAR(36)`:** Toàn bộ thực thể (trừ `user_pinned_roadmaps` dùng khóa chính tổng hợp) dùng UUID v4 `VARCHAR(36)` để tránh lỗi serialize `BigInt` sang JSON trong JavaScript và thống nhất kiểu cho `coin_transactions.reference_id`.
2. **Tổng số bảng vật lý là 16 bảng:** Tách mục số 2 của `PROJECT.md` (`refresh_tokens & otp_codes`) thành 2 bảng độc lập `refresh_tokens` và `otp_codes`, giữ đủ quan hệ khóa ngoại và index.
3. **`JwtAuthGuard` kích hoạt toàn cục (`APP_GUARD`):** Mọi endpoint mặc định yêu cầu JWT hợp lệ trừ khi gắn `@Public()` (như `/api/v1/health`, `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/refresh`, `/api/v1/auth/otp/*`, `/api/v1/auth/oauth/google`).
4. **Cơ chế gắn kết giữa `SETUP` và `AUTH` phía Frontend:** `SETUP` không import trực tiếp `stores/auth.store.ts` hay `stores/theme.store.ts` (thuộc quyền sở hữu của `AUTH`); thay vào đó cung cấp `configureApiAuth()` và `LayoutStatusProvider` để `AUTH` kết nối vào mà `SETUP` vẫn build và test độc lập 100%.
5. **Biến môi trường Seed dev-only:** `prisma/seed.ts` đọc `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` từ `.env` (chỉ có giá trị gợi ý mẫu trong `.env.example`, không chứa mật khẩu thật và báo cảnh báo nếu dùng giá trị mẫu ở `NODE_ENV=production`).
6. **Không cài Redis / BullMQ:** Chạy trực tiếp trên MySQL 8.0 + `@nestjs/event-emitter` theo đúng phạm vi phiên bản cá nhân đã chốt trong `PROJECT.md`.

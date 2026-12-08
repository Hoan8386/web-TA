# User Stories — Module SETUP (Khởi tạo Dự án, Hạ tầng & Trang Khung)

## 1. Tóm tắt phạm vi module

Module **SETUP** xây dựng toàn bộ nền tảng kỹ thuật cho dự án **Personal Vocabulary App** bên trong thư mục `website/`, đảm bảo ứng dụng khởi chạy sạch trên Windows (Node.js 22 LTS + pnpm + MySQL 8.0) và sẵn sàng cho các module chức năng phát triển song song không xung đột file:

- Khởi tạo monorepo **pnpm Workspaces** gồm 3 gói: `apps/web` (Next.js 15), `apps/api` (NestJS 11), `packages/shared` (types/DTO dùng chung), cùng `.env.example`, `docker-compose.yml` và thư mục lưu trữ cục bộ `uploads/`.
- Tạo đầy đủ **DDL MySQL 8.0+** (`website/database/schema.sql`), đồng bộ 1-1 với **Prisma Schema** (`website/apps/api/prisma/schema.prisma`) cho cả 15 bảng dữ liệu và script **Seed** dữ liệu mẫu.
- Dựng khung **Backend NestJS 11** (`/api/v1`, CORS, `cookie-parser`, `ValidationPipe`, static `/uploads/*`, đăng ký sẵn 7 module rỗng, `PrismaService`, Guards, Interceptor/Filter chuẩn response và `PracticeCompletedEvent`).
- Dựng khung **Frontend Next.js 15** (Tailwind CSS v4 phong cách "vở ghi chép" hỗ trợ Light/Dark mode, shadcn/ui base components, Dashboard Shell với Sidebar/Header, và các thư viện nền `api-client`, `query-client`, `tts-player`, `utils`).
- Thiết lập sẵn cấu hình `typecheck`, `lint`, `build` và kiểm thử tự động (`Jest + Supertest`, `Vitest + React Testing Library`) chạy offline.

---

## 2. User Stories & Acceptance Criteria

### SETUP-01: Khởi tạo Monorepo pnpm Workspaces, cấu hình môi trường & lưu trữ cục bộ
> **Là** lập trình viên, **tôi muốn** có cấu trúc monorepo `website/` với pnpm Workspaces, file `.env.example`, `docker-compose.yml` và thư mục `uploads/` chuẩn hóa, **để** cài đặt và khởi chạy toàn bộ hệ thống nhất quán trên Windows hoặc Docker mà không lộ thông tin nhạy cảm.

**Acceptance Criteria:**
- **Given** môi trường đã cài Node.js 22 LTS và pnpm 11+ tại thư mục `website/`
- **When** chạy lệnh `pnpm install`
- **Then** toàn bộ dependencies của 3 workspace (`apps/web`, `apps/api`, `packages/shared`) được cài đặt thành công không báo lỗi thiếu peer dependency nghiêm trọng, và `pnpm-workspace.yaml` khai báo đúng `apps/*` và `packages/*`.
- **Given** kho mã nguồn mới clone chưa cấu hình `.env`
- **When** kiểm tra các file `website/.env.example`, `website/apps/api/.env.example`, `website/apps/web/.env.example`
- **Then** đầy đủ các biến mẫu (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `PORT`, `NEXT_PUBLIC_API_URL`, thông tin tài khoản seed mẫu) đều có mặt và **không chứa** mật khẩu hay API key thật.
- **Given** nhu cầu lưu trữ file cục bộ và chạy tùy chọn bằng Docker
- **When** kiểm tra thư mục `website/uploads/` và `website/docker-compose.yml`
- **Then** tồn tại sẵn 4 thư mục con `uploads/tts`, `uploads/avatars`, `uploads/wallpapers`, `uploads/ocr` (có `.gitkeep`), và `docker-compose.yml` định nghĩa hợp lệ 3 service `mysql` (`mysql:8.0`), `api`, `web`.

---

### SETUP-02: Thiết kế Database DDL MySQL 8.0+ và Prisma Schema đồng bộ 15 bảng
> **Là** lập trình viên backend, **tôi muốn** có file `database/schema.sql` và `apps/api/prisma/schema.prisma` định nghĩa đồng bộ toàn bộ 15 bảng MySQL 8.0+, **để** mọi module nghiệp vụ có sẵn cấu trúc dữ liệu chuẩn ACID, hỗ trợ tiếng Việt/IPA và tối ưu truy vấn ngay từ đầu.

**Acceptance Criteria:**
- **Given** một database MySQL 8.0+ trống
- **When** thực thi `website/database/schema.sql` hoặc chạy `pnpm db:generate` và `pnpm db:push`
- **Then** toàn bộ 15 bảng được tạo thành công với engine `InnoDB`, charset `utf8mb4`, collation `utf8mb4_unicode_ci`: `users`, `refresh_tokens`, `otp_codes`, `folders`, `decks`, `words`, `roadmaps`, `user_pinned_roadmaps`, `user_word_progress`, `practice_sessions`, `practice_session_items`, `ai_generation_jobs`, `coin_transactions`, `daily_activity_logs`, `store_items`, `user_store_items` *(ghi chú: `refresh_tokens` và `otp_codes` là 2 bảng độc lập nên tổng cộng 16 bảng vật lý tương ứng 15 nhóm thực thể trong đặc tả)*.
- **Given** bảng `words` và `user_word_progress` đã được tạo
- **When** kiểm tra các chỉ mục (index) và ràng buộc duy nhất (unique constraint) trong MySQL
- **Then** `words` có `FULLTEXT INDEX` trên `(term, meaning)`; `user_word_progress` có unique `(user_id, word_id)` và composite index `(user_id, next_review_at, srs_level)`; `user_pinned_roadmaps` có khóa chính tổng hợp `(user_id, roadmap_id)`; `daily_activity_logs` có unique `(user_id, activity_date)`; `user_store_items` có unique `(user_id, item_id)`.
- **Given** yêu cầu phiên bản cá nhân không thương mại hóa
- **When** rà soát `schema.sql` và `schema.prisma`
- **Then** không tồn tại bất kỳ bảng hoặc cột nào liên quan đến gói VIP/PRO, bảng giá, thanh toán VietQR hay Affiliate.

---

### SETUP-03: Nạp dữ liệu mẫu (Seed) chạy lặp lại an toàn cho sử dụng cá nhân
> **Là** người dùng cá nhân, **tôi muốn** chạy một lệnh `pnpm db:seed` để tạo sẵn tài khoản quản trị cá nhân, lộ trình học mở 100% và vật phẩm cửa hàng mẫu, **để** có thể đăng nhập và trải nghiệm ứng dụng ngay lập tức sau khi cài đặt.

**Acceptance Criteria:**
- **Given** database đã đồng bộ schema từ `pnpm db:push`
- **When** chạy lệnh `pnpm db:seed` lần đầu
- **Then** hệ thống tạo thành công:
  1. 01 tài khoản cá nhân mặc định có vai trò `ADMIN` (email/mật khẩu đọc từ biến môi trường mẫu, mật khẩu được băm bằng `bcryptjs`).
  2. Tối thiểu 02 lộ trình học mẫu (`is_published = true`, ví dụ IELTS và TOEIC), mỗi lộ trình có bộ từ hệ thống (`is_system = true`) mở 100% và các từ vựng mẫu đầy đủ `term`, `ipa`, `part_of_speech`, `meaning`, `example_en`, `example_vi`.
  3. Danh sách vật phẩm cửa hàng mẫu thuộc đủ 3 loại `AVATAR`, `WALLPAPER`, `SPECIAL` (`is_active = true`).
- **Given** dữ liệu mẫu đã được nạp trước đó
- **When** chạy lại lệnh `pnpm db:seed` lần thứ hai
- **Then** lệnh thực thi thành công (idempotent bằng `upsert`), không báo lỗi trùng khóa duy nhất và không nhân bản dữ liệu.

---

### SETUP-04: Khởi tạo gói kiểu dữ liệu dùng chung `@vocab/shared`
> **Là** lập trình viên frontend và backend, **tôi muốn** có workspace `packages/shared` chứa chuẩn kiểu response chung và sẵn các file type theo từng module, **để** chia sẻ hợp đồng dữ liệu type-safe giữa FE và BE mà không xung đột khi làm việc song song.

**Acceptance Criteria:**
- **Given** workspace `website/packages/shared`
- **When** kiểm tra cấu trúc thư mục `src/`
- **Then** tồn tại `src/index.ts` re-export đầy đủ `src/modules/common.types.ts` và 7 file riêng theo module: `auth.types.ts`, `vocabulary.types.ts`, `roadmaps.types.ts`, `practice.types.ts`, `ai.types.ts`, `gamification.types.ts`, `admin.types.ts`.
- **Given** `common.types.ts`
- **When** import từ `@vocab/shared` ở cả `apps/api` và `apps/web`
- **Then** cung cấp đầy đủ các kiểu chuẩn `ApiResponse<T>`, `ApiErrorResponse`, `PaginationMeta`, `ErrorCode` và biên dịch TypeScript thành công không lỗi.

---

### SETUP-05: Khởi tạo khung Backend NestJS 11, cấu hình toàn cục và 7 module rỗng
> **Là** lập trình viên backend, **tôi muốn** ứng dụng NestJS 11 đã cài sẵn toàn bộ thư viện cốt lõi, cấu hình sẵn middleware/prefix/uploads và đăng ký sẵn 7 feature module rỗng, **để** các developer khác có thể triển khai module của mình độc lập mà không cần sửa `app.module.ts` hay `package.json`.

**Acceptance Criteria:**
- **Given** ứng dụng `apps/api` được khởi chạy (trên cổng cấu hình `PORT`, mặc định `4000`)
- **When** gửi request `GET /api/v1/health`
- **Then** nhận về HTTP `200` với payload chuẩn `{ "success": true, "data": { "status": "ok", ... } }`.
- **Given** cấu hình toàn cục trong `apps/api/src/main.ts`
- **When** gửi request với trường thừa không khai báo trong DTO hoặc request từ origin Frontend kèm cookie
- **Then** `ValidationPipe` toàn cục (`whitelist: true`, `transform: true`) tự động lọc/validate dữ liệu, CORS cho phép `credentials: true`, `cookie-parser` đọc được cookie, và các file trong `website/uploads/` được serve tĩnh tại đường dẫn `/uploads/*`.
- **Given** tệp `apps/api/src/app.module.ts`
- **When** kiểm tra danh sách imports
- **Then** đã đăng ký sẵn `PrismaModule`, `EventEmitterModule.forRoot()` và đủ 7 shell module trong `src/modules/`: `AuthModule`, `VocabularyModule`, `RoadmapsModule`, `PracticeModule`, `AiGeneratorModule`, `GamificationModule`, `AdminModule`.

---

### SETUP-06: Xây dựng hạ tầng Backend dùng chung (Prisma, Response/Exception, Guards & Events)
> **Là** lập trình viên backend, **tôi muốn** có sẵn `PrismaService`, `ResponseInterceptor`, `HttpExceptionFilter`, `JwtAuthGuard`, `AdminGuard`, decorator `@CurrentUser`/`@Public` và hợp đồng sự kiện `PracticeCompletedEvent`, **để** mọi API có định dạng response, xử lý lỗi, phân quyền và giao tiếp liên module đồng nhất.

**Acceptance Criteria:**
- **Given** một controller trả về dữ liệu bất kỳ hoặc ném `HttpException`
- **When** đi qua `ResponseInterceptor` và `HttpExceptionFilter` toàn cục
- **Then** response thành công luôn có dạng `{ "success": true, "data": ..., "meta"?: ... }`; response lỗi luôn có dạng `{ "success": false, "error": { "code": "...", "message": "..." } }` kèm HTTP status tương ứng.
- **Given** route được bảo vệ bởi `JwtAuthGuard` và/hoặc `AdminGuard`
- **When** gửi request thiếu/sai Bearer token hoặc token có `role = USER` truy cập route `AdminGuard`
- **Then** hệ thống lần lượt trả về HTTP `401 Unauthorized` và HTTP `403 Forbidden`; khi route gắn `@Public()`, request được đi qua không cần token; khi token hợp lệ, `@CurrentUser()` trích xuất đúng thông tin user (`id`, `email`, `role`).
- **Given** tệp `apps/api/src/events/practice.events.ts`
- **When** kiểm tra định nghĩa sự kiện `practice.completed`
- **Then** tồn tại hằng tên sự kiện và class/interface `PracticeCompletedEvent` chứa đủ các trường `userId`, `sessionId`, `mode`, `wordsReviewed`, `correctWords`, `durationSeconds`, `baseCoins`.

---

### SETUP-07: Khởi tạo khung Frontend Next.js 15, giao diện Notebook (Light/Dark) và bộ UI nền
> **Là** người học cá nhân, **tôi muốn** ứng dụng web có phong cách "vở ghi chép" sạch sẽ, hỗ trợ Light/Dark mode mượt mà và bộ component UI đồng nhất, **để** có trải nghiệm học tập dễ chịu cho mắt và giao diện thống nhất giữa mọi trang.

**Acceptance Criteria:**
- **Given** ứng dụng `apps/web` sử dụng Next.js 15 App Router, React 19, Tailwind CSS v4
- **When** mở trình duyệt tại root URL `/`
- **Then** `app/layout.tsx` bọc đủ `QueryProvider`, `ThemeProvider` (hỗ trợ chuyển đổi class/attribute Light và Dark mode không lỗi hydration) và `Toaster`; trang `/` chuyển hướng hợp lý tới `/home` (khi đã có phiên đăng nhập) hoặc `/login` (khi chưa đăng nhập).
- **Given** file `apps/web/src/app/globals.css` và thư mục `src/components/ui/`
- **When** render các component nền (`Button`, `Input`, `Card`, `Dialog`, `Badge`, `Tabs`, `Select`, `Skeleton`) ở cả hai chế độ Light và Dark
- **Then** biến CSS của chủ đề Notebook (nền giấy ấm nhẹ ở Light mode, nền tối dịu ở Dark mode, font hỗ trợ đầy đủ dấu tiếng Việt và ký tự phiên âm IPA) được áp dụng nhất quán không lỗi vỡ layout.

---

### SETUP-08: Xây dựng trang khung Dashboard (Sidebar, Header & Main Slot responsive)
> **Là** người học cá nhân, **tôi muốn** có thanh điều hướng bên trái (Sidebar) và thanh tiêu đề (Header) gọn gàng cho toàn bộ phân hệ học tập, **để** di chuyển nhanh giữa các chức năng mà không bị làm phiền bởi quảng cáo hay nút nâng cấp VIP.

**Acceptance Criteria:**
- **Given** người dùng truy cập bất kỳ route nào thuộc nhóm `(dashboard)`
- **When** giao diện `(dashboard)/layout.tsx` được render trên desktop (`>= 1024px`) và mobile (`< 768px`)
- **Then** trên desktop hiển thị Sidebar cố định bên trái chứa đầy đủ liên kết điều hướng (`/home`, `/roadmaps`, `/decks`, `/words`, `/practice`, `/ai`, `/store`, `/settings`, và mục `/admin` cho vai trò `ADMIN`) cùng trạng thái active theo route hiện tại; trên mobile Sidebar thu gọn thành nút mở drawer.
- **Given** thanh Header trong `components/layout/`
- **When** quan sát khu vực Header
- **Then** có sẵn các slot hiển thị: đếm ngược ngày thi mục tiêu, chuỗi Streak, số Xu hiện tại, nút chuyển Light/Dark mode và menu người dùng; **tuyệt đối không** có nút nâng cấp VIP/PRO, bảng giá, quảng cáo hay liên kết thanh toán.

---

### SETUP-09: Xây dựng thư viện Frontend cốt lõi (`api-client`, `query-client`, `tts-player`, `utils`)
> **Là** lập trình viên frontend, **tôi muốn** có sẵn HTTP client tự gắn token/refresh, cấu hình TanStack Query, trình phát âm TTS có fallback trình duyệt và hàm tiện ích dùng chung, **để** mọi module FE gọi API và phát âm từ vựng ổn định, không lặp lại code nền.

**Acceptance Criteria:**
- **Given** module `apps/web/src/lib/api-client.ts`
- **When** gọi API tới backend (`NEXT_PUBLIC_API_URL`)
- **Then** tự động gửi kèm header `Authorization: Bearer <accessToken>` (nếu có) và `credentials: 'include'`; khi gặp lỗi `401` do hết hạn token, tự động gọi endpoint làm mới token một lần rồi phát lại request ban đầu (tránh vòng lặp vô hạn nếu refresh tiếp tục `401`).
- **Given** module `apps/web/src/lib/tts-player.ts`
- **When** yêu cầu phát âm một từ với `(term, voice, speed)`
- **Then** ưu tiên phát audio từ API backend (`/api/v1/...` hoặc `/uploads/tts/...`); nếu request thất bại hoặc ngoại tuyến, tự động fallback sang `window.speechSynthesis` (Web Speech API) với tốc độ tương ứng (`0.75x – 2.0x`) mà không ném lỗi chưa được bắt (unhandled rejection).
- **Given** module `apps/web/src/lib/utils.ts` và `query-client.ts`
- **When** gọi `cn()` và hàm tính số ngày đếm ngược tới `examTargetDate`
- **Then** `cn()` gộp class Tailwind chính xác không xung đột; hàm đếm ngược trả về số ngày còn lại chính xác (và xử lý an toàn khi ngày mục tiêu đã qua hoặc `null`).

---

### SETUP-10: Thiết lập kiểm thử tự động, kiểm tra kiểu và build toàn monorepo trên Windows
> **Là** lập trình viên, **tôi muốn** các lệnh `pnpm typecheck`, `pnpm lint`, `pnpm build` và `pnpm test` chạy thành công hoàn toàn offline trên Windows PowerShell, **để** đảm bảo khung dự án sạch lỗi trước khi bàn giao cho các module chức năng phát triển song song.

**Acceptance Criteria:**
- **Given** mã nguồn module `SETUP` đã hoàn thiện trong `website/`
- **When** chạy lần lượt `pnpm typecheck`, `pnpm lint` và `pnpm build` tại `website/` bằng Windows PowerShell
- **Then** cả 3 lệnh kết thúc với mã thoát `0`, không có lỗi TypeScript hoặc lỗi build ở `packages/shared`, `apps/api` và `apps/web`.
- **Given** môi trường kiểm thử không kết nối Internet hay dịch vụ AI/TTS ngoài
- **When** chạy `pnpm test` tại `website/`
- **Then** bộ test Backend (`Jest + Supertest`) và bộ test Frontend (`Vitest + React Testing Library`) đều thực thi và pass tối thiểu các smoke test nền (response/exception format, health endpoint, `utils`, `tts-player` fallback, render layout shell).

---

## 3. Business Rules & Giới hạn

1. **Vị trí mã nguồn tuyệt đối:** Toàn bộ code, schema, docker, uploads của dự án đặt gọn trong `website/`; không chỉnh sửa hay xóa các tài liệu yêu cầu gốc ngoài `website/`.
2. **Không thương mại hóa:** Không tạo bảng, cột, guard, route hay thành phần UI nào liên quan đến gói VIP/PRO, khóa deck, giới hạn từ, giới hạn lượt gọi AI, thanh toán VietQR, Affiliate hoặc quảng cáo.
3. **Chuẩn cơ sở dữ liệu MySQL 8.0+:**
   - Bắt buộc dùng engine `InnoDB` (đảm bảo ACID cho cập nhật SRS và sổ cái xu) và charset `utf8mb4` / collation `utf8mb4_unicode_ci` (hỗ trợ đầy đủ tiếng Việt, ký tự IPA và emoji).
   - `website/database/schema.sql` và `website/apps/api/prisma/schema.prisma` phải khớp 1-1 về tên bảng, tên cột, kiểu dữ liệu, khóa ngoại và index.
   - Ràng buộc giá trị miền chuẩn theo hệ thống: `users.role` (`USER` | `ADMIN`), `users.theme` (`light` | `dark`), `user_word_progress.srs_level` (`0..5`), `mastery_status` (`UNLEARNED` | `LEARNING` | `MASTERED`), `practice_sessions.mode` (6 chế độ chuẩn), `ai_generation_jobs.mode` (`TOPIC` | `HIGHLIGHT` | `OCR_FILE`) & `status` (`PENDING` | `PROCESSING` | `COMPLETED` | `FAILED`), `store_items.type` (`AVATAR` | `WALLPAPER` | `SPECIAL`), `coin_transactions.reason` (`PRACTICE_REWARD` | `STREAK_BONUS` | `STORE_PURCHASE` | `ADMIN_ADJUST`).
4. **Chuẩn API & Bảo mật:**
   - Mọi API backend dùng prefix `/api/v1`; định dạng JSON thống nhất `{ success, data, meta? }` và `{ success: false, error: { code, message, details? } }`.
   - Không hardcode mật khẩu thật, JWT secret thật hoặc `GEMINI_API_KEY` thật vào bất kỳ file nào trong kho mã nguồn; mọi cấu hình nhạy cảm đọc qua biến môi trường và khai báo mẫu trong `.env.example`.
5. **Tách biệt quyền sở hữu file cho phát triển song song:**
   - `SETUP` cài đặt sẵn toàn bộ thư viện cốt lõi trong `package.json` của `apps/api` và `apps/web`, đăng ký sẵn 7 feature module trong `app.module.ts` và tạo sẵn 7 file type rỗng trong `packages/shared/src/modules/` để các module sau không sửa đè file dùng chung.
6. **Tương thích Windows cục bộ:**
   - Không bắt buộc Redis/BullMQ; mọi script trong `package.json` chạy được trên Windows PowerShell (tránh cú pháp chỉ chạy trên Bash như `rm -rf`, `export VAR=...`).
   - File tĩnh phục vụ từ local disk `website/uploads/*` qua NestJS tại `/uploads/*`.

---

## 4. Ngoài phạm vi

Các hạng mục sau **không** thuộc module `SETUP` (thuộc các module nghiệp vụ riêng hoặc ngoài bản web MVP):

- Logic nghiệp vụ chi tiết của 7 module chức năng: đăng nhập/đăng ký/OTP/OAuth & cài đặt hồ sơ (`AUTH`), CRUD thư mục/bộ từ/từ vựng & service sinh TTS thực tế (`VOCAB`), lộ trình & ghim lộ trình (`ROADMAPS`), thuật toán SRS & 6 chế độ luyện tập (`SRS_PRACTICE`, `PRACTICE_MODES`), tích hợp Gemini AI & OCR (`AI_GEN`), tính xu/Streak/Heatmap/Cửa hàng (`GAMIFICATION`), CMS quản trị & Export/Import sao lưu (`ADMIN`), và ghép nối dữ liệu sống trên trang chủ (`DASHBOARD`).
- Hạ tầng Redis / BullMQ (chỉ là tùy chọn mở rộng, không dùng trong bản cá nhân này).
- Lưu trữ đám mây (Cloudflare R2, MinIO, AWS S3).
- Chrome Extension lưu từ nhanh.
- Cấu hình CI/CD hoặc triển khai production lên VPS cụ thể (ngoài file `docker-compose.yml` mẫu).

---

## 5. Giả định

1. **Tạo mới `website/database/schema.sql` từ đầu:** Tài liệu gốc có dẫn chiếu `database/schema.sql` nhưng file chưa tồn tại trong thư mục gốc; `SETUP` tạo mới file này tại `website/database/schema.sql` dựa trên danh sách 15 nhóm bảng đã chốt trong `PROJECT.md` và đặc tả các module.
2. **Số lượng bảng vật lý là 16 bảng:** Mục 2 trong `PROJECT.md` gộp `refresh_tokens & otp_codes` thành một gạch đầu dòng (mục số 2 trong danh sách 15 mục); trong SQL và Prisma hai bảng này được tách thành 2 bảng độc lập có khóa ngoại tới `users`.
3. **Endpoint kiểm tra sức khỏe (`GET /api/v1/health`):** Bổ sung endpoint công khai (`@Public()`) để kiểm tra trạng thái sống của API và kết nối MySQL phục vụ Docker healthcheck và smoke test.
4. **Cổng mặc định và ghi đè linh hoạt:** Backend mặc định chạy ở cổng `4000`, Frontend mặc định ở cổng `3000`; cả hai đều cho phép ghi đè qua biến môi trường `PORT` để chạy kiểm thử tự động trên cổng ngẫu nhiên còn trống.
5. **Định dạng lỗi API chuẩn hóa:** Tài liệu gốc chỉ quy định chi tiết cấu trúc response thành công `{ success, data, meta }`; `SETUP` chốt cấu trúc lỗi đối xứng `{ success: false, error: { code, message, details? } }` để Frontend xử lý thông báo nhất quán.
6. **Chuyển hướng trang chủ `/` trước khi có `AUTH`:** Ở giai đoạn `SETUP`, trang `/` kiểm tra trạng thái token/phiên hiện có (hoặc chuyển hướng mặc định sang `/home` và để guard phía client/API điều hướng sang `/login` khi chưa xác thực) sao cho các trang con trong `(dashboard)` vẫn truy cập kiểm thử được khung giao diện.
7. **Thông tin tài khoản Seed mẫu:** Script `seed.ts` đọc `SEED_ADMIN_EMAIL` và `SEED_ADMIN_PASSWORD` từ biến môi trường (có fallback chỉ dùng cho môi trường dev/local khi chạy seed, được ghi rõ trong `.env.example`, không dùng cho production).
8. **Tên package nội bộ:** Chốt tên workspace trong `package.json` là `@vocab/shared`, `@vocab/api`, `@vocab/web` đúng như các lệnh mẫu trong `PROJECT.md`.

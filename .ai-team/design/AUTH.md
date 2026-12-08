# Thiết kế Kiến trúc & Kỹ thuật — Module AUTH (Xác thực & Hồ sơ cá nhân)

> **Tham chiếu:** `.ai-team/PROJECT.md`, `.ai-team/stories/AUTH.md`, `.ai-team/stories/SETUP.md`, `docs/01-tech-stack.md` – `docs/04-api-design.md`.
> **Phạm vi mã nguồn:** Toàn bộ mã nguồn nằm trong `website/` (`packages/shared`, `apps/api`, `apps/web`). Không chứa tính năng thương mại hóa (VIP/PRO, Paywall, VietQR, Affiliate).

---

## 1. Tổng quan giải pháp

Module **AUTH** cung cấp lớp xác thực, quản lý phiên làm việc, phân quyền người dùng (`USER` / `ADMIN`), quản lý hồ sơ cá nhân và cấu hình học tập dùng chung cho toàn bộ ứng dụng **Personal Vocabulary App**:

- **Chiến lược xác thực kép (Hybrid JWT):**
  - **Access Token (JWT, mặc định 15 phút):** Ký bằng `JWT_ACCESS_SECRET`, gửi qua header `Authorization: Bearer <token>`, lưu **trong bộ nhớ RAM (Zustand in-memory)** trên Frontend để giảm thiểu rủi ro XSS.
  - **Refresh Token (chuỗi ngẫu nhiên mật mã 48 bytes, mặc định 7 ngày):** Lưu dạng **băm SHA-256** trong bảng `refresh_tokens` (MySQL 8.0), gửi qua **Cookie `HttpOnly`**, `SameSite=Lax`, `Path=/api/v1/auth` (`Secure` tự bật khi `NODE_ENV=production` chạy HTTPS). Hỗ trợ **Rotation** (xoay vòng mỗi lần refresh) và **Reuse Detection** (phát hiện dùng lại token đã thu hồi → thu hồi toàn bộ phiên của user).
- **Phương thức đăng nhập ưu tiên chạy local không phụ thuộc dịch vụ ngoài:**
  - **Mặc định:** Email + Password (`bcryptjs`, `10` salt rounds) hoạt động ngay trên máy Windows cá nhân.
  - **Tùy chọn 1 — Email OTP 6 số:** Lưu bản băm kèm hạn 5 phút, tối đa 5 lần nhập sai, cooldown 60 giây. Khi chưa cấu hình SMTP trong `.env`, mã OTP được ghi ra console Backend để dùng/test local.
  - **Tùy chọn 2 — Google OAuth:** Chỉ kích hoạt khi cấu hình `GOOGLE_CLIENT_ID`; xác minh chữ ký RS256 + `aud`/`iss`/`exp` của Google ID Token qua adapter tách biệt (`GoogleOAuthVerifier`) giúp dễ mock trong unit/integration test offline.
- **Quản lý hồ sơ & cá nhân hóa đồng bộ:**
  - Endpoint `GET /api/v1/users/me`, `PATCH /api/v1/users/me`, `POST /api/v1/users/me/avatar`, `PATCH /api/v1/users/me/password` luôn xác định người dùng từ `@CurrentUser()` (trích xuất từ JWT), tuyệt đối không nhận `userId`, `role`, `coinBalance`, `currentStreak` từ body.
  - Frontend quản lý 3 Zustand store tách biệt (`auth.store.ts`, `theme.store.ts`, `audio.store.ts`): `theme` và `audio` được persist vào `localStorage` để tránh nháy giao diện/mất giọng đọc trước khi tải xong API, sau đó tự đồng bộ lại từ `GET /api/v1/users/me`.
  - Hỗ trợ kiểm tra nhắc học phía trình duyệt (`StudyReminderWatcher`), đếm ngược ngày thi mục tiêu (`ExamCountdownBadge`), chuẩn hóa tên hiển thị chống lỗi `undefined`/`null` và tải ảnh đại diện lưu tại `website/uploads/avatars/`.

---

## 2. Data model (Bảng, trường, quan hệ)

Module **AUTH** sử dụng trực tiếp **3 bảng** trong cơ sở dữ liệu **MySQL 8.0+** (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`) đã được định nghĩa ở module `SETUP` (`website/database/schema.sql` & `website/apps/api/prisma/schema.prisma`):

### 2.1. Bảng `users`
Lưu thông tin tài khoản, hồ sơ cá nhân, cấu hình học tập và các chỉ số tổng hợp (một số cột chỉ đọc từ góc độ AUTH vì được cập nhật bởi module `GAMIFICATION`).

| Cột (MySQL) | Trường Prisma | Kiểu dữ liệu | Ràng buộc / Mặc định | Quyền sở hữu ghi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `CHAR(36)` | `PK`, UUID v4 | AUTH |
| `email` | `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` (luôn lưu lowercase + trim) | AUTH |
| `password_hash` | `passwordHash` | `VARCHAR(255)` | `NULL` (null nếu tạo bằng OTP/Google) | AUTH |
| `display_name` | `displayName` | `VARCHAR(100)` | `NOT NULL` (API validate 2–60 ký tự) | AUTH |
| `avatar_url` | `avatarUrl` | `VARCHAR(500)` | `NULL` (`/uploads/avatars/...` hoặc URL ảnh) | AUTH / GAMIFICATION |
| `active_wallpaper_url` | `activeWallpaperUrl` | `VARCHAR(500)` | `NULL` | GAMIFICATION (AUTH chỉ đọc) |
| `role` | `role` | `ENUM('USER','ADMIN')` | `NOT NULL`, `DEFAULT 'USER'` | Hệ thống / Seed (AUTH chỉ set `'USER'` khi tự đăng ký) |
| `coin_balance` | `coinBalance` | `INT` | `NOT NULL`, `DEFAULT 0` | GAMIFICATION (AUTH chỉ đọc) |
| `current_streak` | `currentStreak` | `INT` | `NOT NULL`, `DEFAULT 0` | GAMIFICATION (AUTH chỉ đọc) |
| `longest_streak` | `longestStreak` | `INT` | `NOT NULL`, `DEFAULT 0` | GAMIFICATION (AUTH chỉ đọc) |
| `last_study_date` | `lastStudyDate` | `DATE` | `NULL` | GAMIFICATION (AUTH chỉ đọc) |
| `exam_name` | `examName` | `VARCHAR(100)` | `NULL` | AUTH |
| `exam_target_date` | `examTargetDate` | `DATE` | `NULL` | AUTH |
| `reminder_time` | `reminderTime` | `VARCHAR(5)` | `NULL` (`HH:mm`, `00:00`–`23:59`) | AUTH |
| `tts_voice` | `ttsVoice` | `VARCHAR(50)` | `NOT NULL`, `DEFAULT 'Aria'` (`Aria`\|`Andrew`\|`Sonia`\|`Ryan`) | AUTH |
| `tts_speed` | `ttsSpeed` | `DECIMAL(3,2)` | `NOT NULL`, `DEFAULT 1.00` (miền `0.75`–`2.00`) | AUTH |
| `theme` | `theme` | `ENUM('light','dark')` | `NOT NULL`, `DEFAULT 'light'` | AUTH |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP(3)` | Hệ thống |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL`, `ON UPDATE CURRENT_TIMESTAMP(3)` | Hệ thống |

### 2.2. Bảng `refresh_tokens`
Quản lý vòng đời các phiên đăng nhập bằng Refresh Token (hỗ trợ xoay vòng và thu hồi theo thiết bị hoặc toàn bộ phiên khi đổi mật khẩu).

| Cột (MySQL) | Trường Prisma | Kiểu dữ liệu | Ràng buộc / Mặc định | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `CHAR(36)` | `PK`, UUID v4 | |
| `user_id` | `userId` | `CHAR(36)` | `NOT NULL`, `FK → users.id (ON DELETE CASCADE)` | Index `idx_refresh_tokens_user_id` |
| `token_hash` | `tokenHash` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | SHA-256 hex (64 ký tự) của raw refresh token |
| `expires_at` | `expiresAt` | `DATETIME(3)` | `NOT NULL` | Mặc định `created_at + 7 ngày` |
| `revoked_at` | `revokedAt` | `DATETIME(3)` | `NULL` | Khác `NULL` nghĩa là đã thu hồi / đã rotate |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP(3)` | |

### 2.3. Bảng `otp_codes`
Lưu mã OTP 6 chữ số dạng băm cho luồng đăng nhập bằng Email OTP (không phụ thuộc Redis).

| Cột (MySQL) | Trường Prisma | Kiểu dữ liệu | Ràng buộc / Mặc định | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `CHAR(36)` | `PK`, UUID v4 | |
| `user_id` | `userId` | `CHAR(36)` | `NULL`, `FK → users.id (ON DELETE CASCADE)` | Cho phép `NULL` vì user mới có thể đăng nhập OTP lần đầu trước khi tồn tại trong `users` |
| `email` | `email` | `VARCHAR(255)` | `NOT NULL` | Luôn lưu lowercase; composite index `(email, created_at)` |
| `code_hash` | `codeHash` | `VARCHAR(255)` | `NOT NULL` | HMAC-SHA256 (`email + ":" + code`, key `JWT_ACCESS_SECRET`) hoặc bcryptjs |
| `attempts` | `attempts` | `INT` | `NOT NULL`, `DEFAULT 0` | Giới hạn tối đa `5` lần nhập sai |
| `expires_at` | `expiresAt` | `DATETIME(3)` | `NOT NULL` | `created_at + 5 phút` |
| `used_at` | `usedAt` | `DATETIME(3)` | `NULL` | Khác `NULL` khi đã xác thực hoặc bị thay thế bởi OTP mới |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP(3)` | Dùng để kiểm tra cooldown 60 giây |

### 2.4. Quan hệ thực thể (ER Diagram)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has many (CASCADE)"
    users ||--o{ otp_codes : "optional (CASCADE)"

    users {
        char36 id PK
        varchar255 email UK
        varchar255 password_hash
        varchar100 display_name
        varchar500 avatar_url
        enum role
        varchar100 exam_name
        date exam_target_date
        varchar5 reminder_time
        varchar50 tts_voice
        decimal tts_speed
        enum theme
    }

    refresh_tokens {
        char36 id PK
        char36 user_id FK
        varchar255 token_hash UK
        datetime expires_at
        datetime revoked_at
        datetime created_at
    }

    otp_codes {
        char36 id PK
        char36 user_id FK
        varchar255 email
        varchar255 code_hash
        int attempts
        datetime expires_at
        datetime used_at
        datetime created_at
    }
```

---

## 3. Thiết kế API (`/api/v1`)

Mọi API tuân thủ định dạng toàn cục từ `SETUP`:
- **Thành công:** `{ "success": true, "data": <payload> }`
- **Lỗi:** `{ "success": false, "error": { "code": "<ERROR_CODE>", "message": "<Thông báo tiếng Việt>", "details"?: [...] } }`
- **Cookie Refresh Token:** Tên cookie `refresh_token`, thuộc tính `HttpOnly; SameSite=Lax; Path=/api/v1/auth; Max-Age=604800` (thêm `Secure` khi `COOKIE_SECURE=true` hoặc `NODE_ENV=production`).

### 3.1. Cấu trúc đối tượng `UserProfile` chuẩn (trả về ở mọi endpoint trả user)
Tuyệt đối **không** chứa `passwordHash`:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "learner@example.com",
  "displayName": "Minh Anh",
  "avatarUrl": "/uploads/avatars/550e8400-1733664000-a1b2c3.png",
  "activeWallpaperUrl": null,
  "role": "USER",
  "hasPassword": true,
  "coinBalance": 0,
  "currentStreak": 0,
  "longestStreak": 0,
  "lastStudyDate": null,
  "examName": "IELTS 7.5",
  "examTargetDate": "2027-03-15",
  "reminderTime": "20:30",
  "ttsVoice": "Aria",
  "ttsSpeed": 1.0,
  "theme": "light",
  "createdAt": "2026-12-08T13:20:00.000Z",
  "updatedAt": "2026-12-08T13:20:00.000Z"
}
```

> **Quy tắc serialize:** `examTargetDate` và `lastStudyDate` luôn định dạng `YYYY-MM-DD` (hoặc `null`) để tránh lệch ngày theo múi giờ; `ttsSpeed` chuyển về `number`; `displayName` đi qua hàm `normalizeDisplayName(user.displayName, user.email)` để không bao giờ trả `null`/`""`/`"undefined"`.

### 3.2. Danh sách Endpoint Nhóm Xác thực (`/api/v1/auth`)

| # | Method | Path | Guard | Mô tả |
| :- | :--- | :--- | :--- | :--- |
| 1 | `GET` | `/api/v1/auth/providers` | `@Public()` | Trả cấu hình phương thức đăng nhập đang bật (Google OAuth, OTP) |
| 2 | `POST` | `/api/v1/auth/register` | `@Public()` | Đăng ký tài khoản mới bằng Email + Password |
| 3 | `POST` | `/api/v1/auth/login` | `@Public()` | Đăng nhập bằng Email + Password |
| 4 | `POST` | `/api/v1/auth/refresh` | `@Public()` | Làm mới Access Token & xoay vòng Refresh Token từ `HttpOnly Cookie` |
| 5 | `POST` | `/api/v1/auth/logout` | `@Public()` | Thu hồi Refresh Token hiện tại và xóa Cookie |
| 6 | `POST` | `/api/v1/auth/otp/request` | `@Public()` | Sinh & gửi mã OTP 6 số (SMTP hoặc console local) |
| 7 | `POST` | `/api/v1/auth/otp/verify` | `@Public()` | Xác thực OTP 6 số, tạo tài khoản nếu chưa có và cấp Token |
| 8 | `POST` | `/api/v1/auth/oauth/google` | `@Public()` | Xác minh Google ID Token và đăng nhập / liên kết tài khoản |

### 3.3. Danh sách Endpoint Nhóm Hồ sơ & Cài đặt (`/api/v1/users`)

| # | Method | Path | Guard | Mô tả |
| :- | :--- | :--- | :--- | :--- |
| 9 | `GET` | `/api/v1/users/me` | `JwtAuthGuard` | Lấy đầy đủ hồ sơ & cấu hình cá nhân của người dùng hiện tại |
| 10 | `PATCH` | `/api/v1/users/me` | `JwtAuthGuard` | Cập nhật tên hiển thị, ngày thi, giờ nhắc học, TTS, giao diện Sáng/Tối |
| 11 | `POST` | `/api/v1/users/me/avatar` | `JwtAuthGuard` | Tải ảnh đại diện (`multipart/form-data`, field `file`, JPG/PNG/WEBP ≤ 2 MB) |
| 12 | `PATCH` | `/api/v1/users/me/password` | `JwtAuthGuard` | Đổi mật khẩu hiện tại và thu hồi toàn bộ phiên khác |

### 3.4. Chi tiết Request / Response / Mã lỗi từng Endpoint

#### 1. `GET /api/v1/auth/providers`
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "googleEnabled": false,
      "googleClientId": null,
      "otpEnabled": true,
      "otpDelivery": "console"
    }
  }
  ```

#### 2. `POST /api/v1/auth/register`
- **Request Body:**
  ```json
  {
    "email": "learner@example.com",
    "password": "Password123",
    "displayName": "Minh Anh"
  }
  ```
- **Validate:** `email` chuẩn RFC (sau trim + lowercase); `password` `8..128` ký tự; `displayName` sau trim `2..60` ký tự.
- **Response `201`** (+ `Set-Cookie: refresh_token=...`):
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "<jwt>",
      "expiresIn": 900,
      "user": { "...UserProfile..." }
    }
  }
  ```
- **Mã lỗi:**
  - `400 VALIDATION_ERROR` — dữ liệu sai định dạng / mật khẩu < 8 ký tự / tên rỗng.
  - `409 AUTH_EMAIL_EXISTS` — email đã được đăng ký.

#### 3. `POST /api/v1/auth/login`
- **Request Body:** `{ "email": "learner@example.com", "password": "Password123" }`
- **Response `200`** (+ `Set-Cookie: refresh_token=...`): `{ accessToken, expiresIn, user }`.
- **Mã lỗi:**
  - `400 VALIDATION_ERROR` — thiếu email hoặc mật khẩu.
  - `401 AUTH_INVALID_CREDENTIALS` — sai email hoặc mật khẩu ("Email hoặc mật khẩu không chính xác").
  - `401 AUTH_PASSWORD_NOT_SET` — tài khoản tồn tại nhưng `password_hash = null` ("Tài khoản chưa thiết lập mật khẩu. Vui lòng đăng nhập bằng Email OTP hoặc Google.").

#### 4. `POST /api/v1/auth/refresh`
- **Request:** Không cần body; đọc cookie `refresh_token`.
- **Response `200`** (+ `Set-Cookie: refresh_token=<new_token>`): `{ accessToken, expiresIn, user }`.
- **Mã lỗi** (tất cả đều gửi `Clear-Cookie: refresh_token`):
  - `401 AUTH_REFRESH_TOKEN_MISSING` — không có cookie.
  - `401 AUTH_REFRESH_TOKEN_INVALID` — hash không tồn tại trong DB.
  - `401 AUTH_REFRESH_TOKEN_EXPIRED` — `expires_at <= NOW()`.
  - `401 AUTH_REFRESH_TOKEN_REVOKED` — token đã bị thu hồi (kích hoạt thu hồi toàn bộ phiên của `user_id` đó).

#### 5. `POST /api/v1/auth/logout`
- **Request:** Đọc cookie `refresh_token` (nếu có).
- **Response `200`** (+ `Clear-Cookie: refresh_token`): `{ "loggedOut": true }`.
- **Mã lỗi:** Không báo lỗi ngay cả khi cookie trống hoặc hết hạn (idempotent logout).

#### 6. `POST /api/v1/auth/otp/request`
- **Request Body:** `{ "email": "learner@example.com" }`
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "message": "Mã OTP 6 số đã được gửi tới email của bạn",
      "expiresInSeconds": 300,
      "cooldownSeconds": 60,
      "deliveryChannel": "console"
    }
  }
  ```
- **Mã lỗi:**
  - `400 VALIDATION_ERROR` — email không hợp lệ.
  - `429 AUTH_OTP_COOLDOWN` — yêu cầu lại trong vòng 60 giây (`details: { retryAfterSeconds }`).

#### 7. `POST /api/v1/auth/otp/verify`
- **Request Body:** `{ "email": "learner@example.com", "code": "123456" }`
- **Validate:** `code` đúng 6 chữ số (`^\d{6}$`).
- **Response `200`** (+ `Set-Cookie: refresh_token=...`): `{ accessToken, expiresIn, user, isNewUser }`.
- **Mã lỗi:**
  - `400 VALIDATION_ERROR` — mã không đúng 6 chữ số hoặc email sai.
  - `401 AUTH_OTP_INVALID` — sai mã OTP hoặc chưa yêu cầu OTP (`details: { remainingAttempts }`).
  - `401 AUTH_OTP_EXPIRED` — mã OTP đã hết hạn quá 5 phút.
  - `401 AUTH_OTP_MAX_ATTEMPTS` — đã nhập sai quá 5 lần, cần yêu cầu mã mới.

#### 8. `POST /api/v1/auth/oauth/google`
- **Request Body:** `{ "idToken": "<google_jwt_id_token>" }`
- **Response `200`** (+ `Set-Cookie: refresh_token=...`): `{ accessToken, expiresIn, user, isNewUser }`.
- **Mã lỗi:**
  - `400 VALIDATION_ERROR` — thiếu `idToken`.
  - `401 AUTH_GOOGLE_TOKEN_INVALID` — chữ ký sai, hết hạn, sai `audience` hoặc email chưa xác minh.
  - `503 AUTH_GOOGLE_NOT_CONFIGURED` — biến môi trường `GOOGLE_CLIENT_ID` chưa được thiết lập.

#### 9. `GET /api/v1/users/me`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Response `200`:** `{ success: true, data: <UserProfile> }`.
- **Mã lỗi:** `401 UNAUTHORIZED`, `404 USER_NOT_FOUND`.

#### 10. `PATCH /api/v1/users/me`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Request Body** (mọi trường đều optional; các trường không khai báo bị `ValidationPipe` loại bỏ/từ chối):
  ```json
  {
    "displayName": "Minh Anh",
    "examName": "IELTS 7.5",
    "examTargetDate": "2027-03-15",
    "reminderTime": "20:30",
    "ttsVoice": "Aria",
    "ttsSpeed": 1.25,
    "theme": "dark"
  }
  ```
- **Validate:**
  - `displayName`: string, sau trim `2..60` ký tự.
  - `examName`: `string | null`, tối đa `100` ký tự (chuỗi rỗng sau trim chuyển thành `null`).
  - `examTargetDate`: `string | null`, khớp `^\d{4}-\d{2}-\d{2}$` và là ngày tồn tại thực tế trên lịch Gregorian.
  - `reminderTime`: `string | null`, khớp `^([01]\d|2[0-3]):[0-5]\d$`.
  - `ttsVoice`: enum `'Aria' | 'Andrew' | 'Sonia' | 'Ryan'`.
  - `ttsSpeed`: number trong `[0.75, 2.0]`.
  - `theme`: enum `'light' | 'dark'`.
- **Response `200`:** `{ success: true, data: <UserProfile> }`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

#### 11. `POST /api/v1/users/me/avatar`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: multipart/form-data`
- **Form Data:** `file` (JPG, PNG hoặc WEBP, tối đa `2 MB`).
- **Response `200`:** `{ success: true, data: <UserProfile> }`.
- **Mã lỗi:**
  - `400 AUTH_AVATAR_REQUIRED` — không đính kèm file.
  - `400 AUTH_INVALID_AVATAR_TYPE` — sai MIME hoặc sai magic bytes (từ chối `.svg`, `.exe`, file giả mạo đuôi).
  - `400 AUTH_AVATAR_TOO_LARGE` — vượt quá 2 MB.
  - `401 UNAUTHORIZED`.

#### 12. `PATCH /api/v1/users/me/password`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Request Body:** `{ "currentPassword": "OldPassword123", "newPassword": "NewPassword456" }`
- **Response `200`** (+ `Set-Cookie: refresh_token=<new_token>` sau khi thu hồi toàn bộ phiên cũ):
  ```json
  {
    "success": true,
    "data": {
      "changed": true,
      "accessToken": "<new_jwt>",
      "expiresIn": 900
    }
  }
  ```
- **Mã lỗi:**
  - `400 VALIDATION_ERROR` — mật khẩu mới `< 8` hoặc `> 128` ký tự.
  - `400 AUTH_PASSWORD_NOT_SET` — tài khoản đăng nhập OAuth/OTP chưa có mật khẩu hiện tại.
  - `400 AUTH_PASSWORD_SAME_AS_OLD` — mật khẩu mới trùng mật khẩu hiện tại.
  - `401 AUTH_CURRENT_PASSWORD_INCORRECT` — mật khẩu hiện tại không đúng.
  - `401 UNAUTHORIZED`.

---

## 4. Luồng xử lý chính

### 4.1. Luồng đăng nhập, khởi tạo phiên và tự động Refresh Token

```mermaid
sequenceDiagram
    participant U as Trình duyệt (Next.js)
    participant S as Zustand Stores (auth/theme/audio)
    participant C as api-client.ts
    participant API as NestJS AuthModule
    participant DB as MySQL 8.0

    Note over U,API: 1. Đăng nhập lần đầu
    U->>API: POST /api/v1/auth/login { email, password }
    API->>DB: Tìm user theo email (lowercase), bcryptjs.compare()
    API->>DB: INSERT refresh_tokens (SHA-256 tokenHash, +7 ngày)
    API-->>U: 200 { accessToken, user } + Set-Cookie(refresh_token, HttpOnly)
    U->>S: setSession(accessToken, user) + sync theme & audio stores
    U->>U: Chuyển hướng sang /home

    Note over U,API: 2. Khi Access Token hết hạn (401) hoặc vừa F5 reload trang
    C->>API: GET /api/v1/users/me (Bearer expired hoặc rỗng)
    API-->>C: 401 Unauthorized
    C->>API: POST /api/v1/auth/refresh (gửi kèm Cookie refresh_token)
    API->>DB: Transaction: kiểm tra token_hash, đánh dấu revoked_at cũ, tạo token mới
    alt Refresh Token hợp lệ
        API-->>C: 200 { accessToken mới, user } + Set-Cookie(refresh_token mới)
        C->>S: setSession(accessToken mới, user)
        C->>API: Retry request ban đầu với Bearer mới (chỉ 1 lần)
        API-->>C: 200 dữ liệu mong muốn
    else Refresh Token thiếu / hết hạn / bị thu hồi
        API-->>C: 401 + Clear-Cookie(refresh_token)
        C->>S: clearSession()
        C->>U: Redirect sang /login
    end
```

### 4.2. Luồng đăng nhập bằng Email OTP 6 số
1. Người dùng nhập email tại tab **Email OTP** → gọi `POST /auth/otp/request`.
2. Backend chuẩn hóa email, kiểm tra bản ghi `otp_codes` gần nhất của email trong vòng 60 giây → nếu còn cooldown trả `429`.
3. Backend đặt `used_at = NOW()` cho mọi OTP chưa dùng trước đó của email này, sinh mã 6 chữ số bằng `crypto.randomInt(100000, 1000000)`, tính `code_hash = HMAC-SHA256(email + ':' + code)` và lưu bản ghi mới (`expires_at = NOW() + 5 phút`, `attempts = 0`).
4. `OtpMailerService`: nếu có đủ `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` thì gửi email qua SMTP; nếu không thì in log rõ ràng `[OTP LOCAL] Email=<email> Code=<code> (expires in 5m)` ra server console.
5. Người dùng nhập 6 số → gọi `POST /auth/otp/verify`:
   - Kiểm tra bản ghi OTP mới nhất chưa dùng: kiểm tra hạn dùng (`> NOW()`), `attempts < 5`, so sánh hash bằng `crypto.timingSafeEqual`.
   - Nếu sai: tăng `attempts`; nếu đạt `5` đặt `used_at = NOW()` và trả `401 AUTH_OTP_MAX_ATTEMPTS`.
   - Nếu đúng: trong `prisma.$transaction`, đặt `used_at = NOW()`, tìm `users` theo email; nếu chưa có thì tạo mới (`role = USER`, `password_hash = null`, `display_name = normalizeDisplayName(null, email)`), tạo `refresh_tokens` và trả `{ accessToken, user, isNewUser }` + Set-Cookie.

### 4.3. Luồng đăng nhập bằng Google OAuth (Tùy chọn)
1. Khi trang `/login` mở, Frontend gọi `GET /auth/providers`. Nếu `googleEnabled === false`, nút Google được ẩn hoặc hiển thị trạng thái vô hiệu hóa kèm chú thích *"Chưa cấu hình Google OAuth trong `.env`"*.
2. Khi đã bật, người dùng bấm đăng nhập Google (Google Identity Services) lấy `idToken` gửi tới `POST /auth/oauth/google`.
3. Backend gọi `GoogleOAuthVerifier.verify(idToken, GOOGLE_CLIENT_ID)` xác minh chữ ký RS256 từ Google JWKS (`https://www.googleapis.com/oauth2/v3/certs`, có cache theo `Cache-Control` để tránh gọi lặp) + kiểm tra `aud`, `iss`, `exp`, `email_verified === true`.
4. Tìm tài khoản theo email lowercase: nếu đã tồn tại thì liên kết (chỉ bổ sung `avatar_url` nếu hiện tại `null`), nếu chưa có thì tạo tài khoản `USER` mới (`password_hash = null`), phát hành cặp Access/Refresh Token.

### 4.4. Luồng tải ảnh đại diện (`POST /users/me/avatar`)
1. Client validate sơ bộ phía trình duyệt (MIME `image/jpeg | image/png | image/webp`, `size <= 2 MB`) trước khi gửi `FormData`.
2. Backend nhận file bằng `FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } })`.
3. `AvatarStorageService` kiểm tra **magic bytes** trong buffer (`FF D8 FF` cho JPEG, `89 50 4E 47 0D 0A 1A 0A` cho PNG, `RIFF....WEBP` cho WEBP) — tuyệt đối không tin phần mở rộng hay header client gửi.
4. Sinh tên file an toàn `<userId>-<timestamp>-<8hex>.<ext>`, ghi vào `website/uploads/avatars/` (đảm bảo thư mục tồn tại bằng `fs.mkdir(..., { recursive: true })`), cập nhật `users.avatar_url = '/uploads/avatars/' + filename`.
5. Nếu `avatar_url` cũ bắt đầu bằng `/uploads/avatars/<userId>-` và khác file mới, xóa file cũ bằng `fs.unlink` (bỏ qua lỗi `ENOENT` để tránh crash và không bao giờ xóa nhầm ảnh mẫu của cửa hàng).

### 4.5. Luồng đồng bộ Theme, TTS & Nhắc học phía Frontend
- **Theme (AUTH-11):**
  - `theme.store.ts` lưu vào `localStorage` key `vocab-theme`. Khi chuyển đổi Light/Dark, store cập nhật ngay `document.documentElement.classList.toggle('dark', theme === 'dark')` (0ms không giật), đồng thời gọi `PATCH /users/me { theme }` trong nền nếu đang đăng nhập.
  - Khi đăng nhập trên trình duyệt mới và `GET /users/me` hoàn tất, `theme.store.ts` đồng bộ theo `user.theme`.
- **TTS (AUTH-10):**
  - `audio.store.ts` lưu `{ ttsVoice, ttsSpeed }` vào `localStorage` key `vocab-audio` và đồng bộ từ `GET /users/me`.
  - Tại `/settings`, nút **"Nghe thử"** gọi `ttsPlayer.speak("Practice makes progress every single day.", { voice, speed })` từ `apps/web/src/lib/tts-player.ts` (tự fallback sang Web Speech API khi offline).
- **Nhắc học hàng ngày (AUTH-09):**
  - `StudyReminderWatcher` chạy interval mỗi 60 giây (và kiểm tra ngay khi mount/focus tab) khi `user.reminderTime !== null`.
  - So sánh giờ hiện tại local (`HH:mm >= user.reminderTime`), kiểm tra `user.lastStudyDate !== todayLocalYYYYMMDD`, và kiểm tra khóa `localStorage.getItem('vocab-reminder-notified-' + todayLocalYYYYMMDD) !== '1'`.
  - Nếu thỏa mãn: đánh dấu đã nhắc hôm nay, hiển thị Toast/Banner trong app kèm nút **"Ôn tập ngay"** (`/practice`), và nếu `Notification.permission === 'granted'` thì bắn thêm Web Notification.

---

## 5. Danh sách file sẽ tạo / sửa

*(Đường dẫn tương đối tính từ thư mục gốc `website/`.)*

### 5.1. Gói dùng chung (`packages/shared`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `packages/shared/src/modules/auth.types.ts` | Sửa (thay file rỗng từ SETUP) | Toàn bộ types, constants, enum (`UserRole`, `TtsVoice`, `TTS_VOICE_MAP`, `ThemeMode`, `UserProfile`, request/response contracts, `normalizeDisplayName`) |

### 5.2. Backend (`apps/api`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `apps/api/src/modules/auth/auth.module.ts` | Sửa (từ shell SETUP) | Đăng ký `PassportModule`, `JwtModule`, controllers, services, `JwtStrategy`, `GoogleOAuthVerifier`, `OtpMailerService`, `AvatarStorageService` |
| `apps/api/src/modules/auth/auth.controller.ts` | Tạo mới | Các route `/auth/providers`, `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/otp/request`, `/auth/otp/verify`, `/auth/oauth/google` |
| `apps/api/src/modules/auth/users.controller.ts` | Tạo mới | Các route `/users/me` (GET/PATCH), `/users/me/avatar` (POST), `/users/me/password` (PATCH) |
| `apps/api/src/modules/auth/services/auth.service.ts` | Tạo mới | Logic register, login, refresh rotation + reuse detection, logout, OTP request/verify, Google OAuth |
| `apps/api/src/modules/auth/services/users.service.ts` | Tạo mới | Logic lấy hồ sơ, cập nhật cài đặt cá nhân, đổi mật khẩu, cập nhật avatar, serialize `UserProfile` an toàn |
| `apps/api/src/modules/auth/services/token.service.ts` | Tạo mới | Sinh Access JWT, sinh/hash Refresh Token, thao tác `refresh_tokens`, cấu hình cookie options |
| `apps/api/src/modules/auth/services/otp-mailer.service.ts` | Tạo mới | Gửi mã OTP qua SMTP (khi có cấu hình) hoặc ghi log console local |
| `apps/api/src/modules/auth/services/google-oauth.verifier.ts` | Tạo mới | Xác minh Google ID Token RS256 bằng JWKS (tách interface để mock sạch trong test offline) |
| `apps/api/src/modules/auth/services/avatar-storage.service.ts` | Tạo mới | Validate magic bytes JPG/PNG/WEBP, giới hạn 2 MB, lưu/xóa file an toàn trong `website/uploads/avatars/` |
| `apps/api/src/modules/auth/strategies/jwt.strategy.ts` | Tạo mới | `PassportStrategy(Strategy, 'jwt')` giải mã Bearer token thành `{ id, email, role }` |
| `apps/api/src/modules/auth/dto/register.dto.ts` | Tạo mới | Validation DTO cho đăng ký |
| `apps/api/src/modules/auth/dto/login.dto.ts` | Tạo mới | Validation DTO cho đăng nhập |
| `apps/api/src/modules/auth/dto/otp.dto.ts` | Tạo mới | Validation DTO cho `otp/request` và `otp/verify` |
| `apps/api/src/modules/auth/dto/google-oauth.dto.ts` | Tạo mới | Validation DTO cho `oauth/google` |
| `apps/api/src/modules/auth/dto/update-profile.dto.ts` | Tạo mới | Validation DTO cho `PATCH /users/me` (kèm custom validator kiểm tra ngày lịch hợp lệ `YYYY-MM-DD`) |
| `apps/api/src/modules/auth/dto/change-password.dto.ts` | Tạo mới | Validation DTO cho `PATCH /users/me/password` |
| `apps/api/src/modules/auth/auth.constants.ts` | Tạo mới | Hằng số cookie, TTL mặc định, mã lỗi AUTH, regex giờ/ngày, magic bytes |
| `apps/api/src/modules/auth/__tests__/auth.service.spec.ts` | Tạo mới | Unit test cho toàn bộ nghiệp vụ Auth (register, login, refresh rotation/reuse, OTP, Google OAuth) |
| `apps/api/src/modules/auth/__tests__/users.service.spec.ts` | Tạo mới | Unit test cho profile, chuẩn hóa `displayName`, đổi mật khẩu, validate avatar magic bytes |
| `apps/api/src/modules/auth/__tests__/auth.integration.spec.ts` | Tạo mới | Integration test (Supertest) kiểm tra trọn bộ 12 endpoint, HttpOnly cookie, 400/401/409/429/503 |

### 5.3. Frontend (`apps/web`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `apps/web/src/stores/auth.store.ts` | Tạo mới | Zustand in-memory store lưu `accessToken`, `user`, `status` |
| `apps/web/src/stores/theme.store.ts` | Tạo mới | Zustand persist store lưu `theme` (`light`/`dark`) và đồng bộ class trên `<html>` |
| `apps/web/src/stores/audio.store.ts` | Tạo mới | Zustand persist store lưu `ttsVoice`, `ttsSpeed`, `isPlaying`, `muted` |
| `apps/web/src/features/auth/auth.api.ts` | Tạo mới | Các hàm gọi API `/auth/*` và `/users/me*` qua `apiClient` |
| `apps/web/src/features/auth/auth.schemas.ts` | Tạo mới | Zod schemas validate toàn bộ form Auth & Settings |
| `apps/web/src/features/auth/auth.hooks.ts` | Tạo mới | TanStack Query hooks & mutations (`useMeQuery`, `useLoginMutation`, `useLogoutMutation`, `useUpdateProfileMutation`, ...) |
| `apps/web/src/features/auth/auth.utils.ts` | Tạo mới | `getSafeDisplayName`, `getExamCountdown`, `shouldTriggerStudyReminder`, helper validate file ảnh |
| `apps/web/src/components/auth/AuthGuard.tsx` | Tạo mới | Khởi tạo phiên (refresh cookie → `/users/me` → sync 3 store), bảo vệ route `(dashboard)` và điều hướng ngược khỏi `/login` |
| `apps/web/src/components/auth/StudyReminderWatcher.tsx` | Tạo mới | Theo dõi khung giờ nhắc học hàng ngày (tối đa 1 lần/ngày khi chưa học) |
| `apps/web/src/components/auth/LoginForm.tsx` | Tạo mới | Form đăng nhập Email + Password |
| `apps/web/src/components/auth/RegisterForm.tsx` | Tạo mới | Form đăng ký Email + Password + Tên hiển thị |
| `apps/web/src/components/auth/OtpLoginForm.tsx` | Tạo mới | Form Email OTP 2 bước (nhập email + đếm ngược cooldown 60s → nhập mã 6 số) |
| `apps/web/src/components/auth/GoogleLoginButton.tsx` | Tạo mới | Nút Google OAuth (tự ẩn/disable khi `googleEnabled = false`) |
| `apps/web/src/components/auth/ProfileSettingsCard.tsx` | Tạo mới | Card chỉnh sửa tên hiển thị & tải ảnh đại diện (có preview + kiểm tra ≤ 2 MB) |
| `apps/web/src/components/auth/ExamGoalSettingsCard.tsx` | Tạo mới | Card cài đặt tên kỳ thi, ngày thi mục tiêu, preview đếm ngược & nút xóa mục tiêu |
| `apps/web/src/components/auth/ReminderSettingsCard.tsx` | Tạo mới | Card bật/tắt & chọn khung giờ nhắc học `HH:mm` + cấp quyền thông báo trình duyệt |
| `apps/web/src/components/auth/TtsSettingsCard.tsx` | Tạo mới | Card chọn giọng đọc (4 giọng), tốc độ (`0.75x – 2.0x`) và nút **Nghe thử** |
| `apps/web/src/components/auth/ThemeSettingsCard.tsx` | Tạo mới | Card chọn chế độ Sáng/Tối trong `/settings` |
| `apps/web/src/components/auth/ThemeToggleButton.tsx` | Tạo mới | Nút chuyển nhanh Light/Dark (gắn Header) đồng bộ DB |
| `apps/web/src/components/auth/ChangePasswordCard.tsx` | Tạo mới | Card đổi mật khẩu (ẩn form khi `hasPassword = false`) |
| `apps/web/src/components/auth/ExamCountdownBadge.tsx` | Tạo mới | Badge đếm ngược ngày thi trên Header (xử lý tương lai / hôm nay / quá khứ / chưa đặt) |
| `apps/web/src/components/auth/UserMenu.tsx` | Tạo mới | Menu người dùng trên Header (avatar, tên hiển thị an toàn, link `/settings`, nút Đăng xuất) |
| `apps/web/src/app/(auth)/login/page.tsx` | Tạo mới | Trang Đăng nhập / Đăng ký / OTP / OAuth phong cách vở ghi chép |
| `apps/web/src/app/(dashboard)/settings/page.tsx` | Tạo mới | Trang Cài đặt cá nhân tích hợp đầy đủ 6 card cấu hình |
| `apps/web/src/features/auth/__tests__/auth.utils.test.ts` | Tạo mới | Vitest unit test cho `getSafeDisplayName`, `getExamCountdown`, `shouldTriggerStudyReminder`, Zod schemas |
| `apps/web/src/components/auth/__tests__/login-page.test.tsx` | Tạo mới | RTL test cho luồng đăng nhập, đăng ký, OTP, trạng thái ẩn Google OAuth |
| `apps/web/src/components/auth/__tests__/settings-page.test.tsx` | Tạo mới | RTL test cho cập nhật hồ sơ, ngày thi, nhắc học, nghe thử TTS, đổi Light/Dark, đổi mật khẩu |

---

## 6. Thay đổi file chung (tối thiểu hóa xung đột)

Thiết kế tuân thủ chặt ranh giới đã phân định ở `PROJECT.md` để không gây xung đột với các module làm song song:

| File chung (thuộc `SETUP`) | Mức độ thay đổi | Chi tiết chính xác cần kiểm tra / nối |
| :--- | :--- | :--- |
| `apps/api/src/app.module.ts` | **Không sửa** | `SETUP` đã import sẵn `AuthModule`. |
| `apps/api/src/main.ts` | **Không sửa** | `SETUP` đã bật `/api/v1`, `cookie-parser`, `ValidationPipe`, CORS `credentials: true` và static `/uploads`. |
| `apps/api/prisma/schema.prisma` & `database/schema.sql` | **Mặc định không sửa** | Chỉ bổ sung cột nếu khi đối chiếu file do `SETUP` sinh ra phát hiện thiếu `otp_codes.email`, `otp_codes.attempts`, `otp_codes.used_at` hoặc `refresh_tokens.revoked_at` (hoặc ánh xạ trực tiếp tên trường tương đương trong `AuthService`). |
| `apps/api/src/common/guards/jwt-auth.guard.ts` | **Kiểm tra tương thích (không sửa nếu khớp)** | Đảm bảo `JwtStrategy` dùng đúng tên strategy `'jwt'` và trả `{ id, email, role }` khớp `@CurrentUser()` và `AdminGuard` của `SETUP`. |
| `apps/web/src/lib/api-client.ts` | **Không sửa (nếu SETUP có hook/callback)** hoặc **sửa tối thiểu 3–5 dòng** | Nối hàm đọc/ghi `accessToken` từ `useAuthStore.getState()` và gọi `POST /auth/refresh` khi gặp `401` (với cơ chế chống gọi song song nhiều refresh cùng lúc bằng 1 promise dùng chung `refreshPromise`, và không retry cho chính các URL `/auth/login`, `/auth/refresh`). |
| `apps/web/src/app/(dashboard)/layout.tsx` | **Sửa tối thiểu (2–4 dòng)** | Bọc children bằng `<AuthGuard>` và gắn `<StudyReminderWatcher />` để bảo vệ toàn bộ route `(dashboard)` và kích hoạt nhắc học. |
| `apps/web/src/components/layout/Header.tsx` | **Sửa tối thiểu (3–5 dòng)** | Thay 3 placeholder slot đã chừa sẵn bởi `SETUP` bằng `<ExamCountdownBadge />`, `<ThemeToggleButton />` và `<UserMenu />` (không đụng slot Streak/Xu của `GAMIFICATION`/`DASHBOARD`). |
| `apps/web/src/app/page.tsx` | **Kiểm tra (sửa tối thiểu nếu cần)** | Đảm bảo root `/` chuyển hướng hợp lý tới `/home` (để `AuthGuard` tự đưa về `/login` nếu chưa có phiên) hoặc kiểm tra trạng thái phiên mượt mà không nháy trang. |

> **Lưu ý cấu hình `.env.example`:** Không thêm khóa thật. Kiểm tra các biến sau đã có trong `website/apps/api/.env.example`: `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_DAYS=7`, `GOOGLE_CLIENT_ID=`, `SMTP_HOST=`, `SMTP_PORT=`, `SMTP_USER=`, `SMTP_PASS=`, `SMTP_FROM=`. Nếu `SETUP` chưa khai báo `SMTP_*` hoặc `JWT_ACCESS_EXPIRES_IN`, có thể thêm các biến mẫu rỗng/mặc định vào cuối `.env.example` mà không sửa các biến hiện có.

---

## 7. Phân rã Task BACKEND và Task FRONTEND

### 7.1. Task SHARED (thực hiện đầu tiên)
- **Task S1 — Hợp đồng kiểu dữ liệu `@vocab/shared` (`auth.types.ts`):**
  - Định nghĩa `UserRole`, `TtsVoice`, `TTS_VOICES`, `TTS_VOICE_MAP`, `TTS_VOICE_META`, `TTS_SPEED_MIN/MAX/STEP/DEFAULT`, `ThemeMode`, `UserProfile`, các request/response interfaces và hàm thuần `normalizeDisplayName`.
  - Chạy `pnpm --filter @vocab/shared typecheck` (hoặc `build`) đảm bảo biên dịch sạch.

### 7.2. Task BACKEND (`apps/api/src/modules/auth/`)
- **Task BE-1 — Hạ tầng JWT Strategy, TokenService & Constants:**
  - Đối chiếu `apps/api/prisma/schema.prisma` và `apps/api/src/common/guards/jwt-auth.guard.ts` của `SETUP`.
  - Cài đặt `auth.constants.ts`, `strategies/jwt.strategy.ts` (đọc `JWT_ACCESS_SECRET`), `services/token.service.ts` (ký JWT 15 phút, sinh raw refresh token 48 bytes bằng `crypto.randomBytes`, băm SHA-256, lưu/thu hồi/rotate trong `refresh_tokens`, helper set/clear `HttpOnly Cookie`).
- **Task BE-2 — Đăng ký, Đăng nhập, Refresh Rotation & Đăng xuất (AUTH-01, AUTH-02, AUTH-03):**
  - Cài đặt DTO (`register.dto.ts`, `login.dto.ts`), các hàm trong `auth.service.ts` và routes trong `auth.controller.ts` (`/auth/providers`, `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`).
  - Xử lý chuẩn các ca biên: email trùng không phân biệt hoa/thường (`409`), tài khoản `password_hash = null` (`401 AUTH_PASSWORD_NOT_SET`), reuse detection khi refresh token đã bị thu hồi.
- **Task BE-3 — Đăng nhập Email OTP 6 số & Google OAuth tùy chọn (AUTH-04, AUTH-05):**
  - Cài đặt `otp.dto.ts`, `google-oauth.dto.ts`, `otp-mailer.service.ts` (hỗ trợ SMTP qua `nodemailer` nếu có sẵn hoặc raw SMTP/console fallback — ưu tiên không thêm dependency lạ; log console rõ ràng khi chưa có SMTP), `google-oauth.verifier.ts` (verify RS256 dùng Node `crypto` + Google JWKS cache hoặc `google-auth-library` nếu `SETUP` đã cài sẵn).
  - Hoàn thiện `POST /auth/otp/request` (cooldown 60s, vô hiệu hóa OTP cũ), `POST /auth/otp/verify` (5 phút, tối đa 5 lần sai, tự tạo user mới nếu chưa có) và `POST /auth/oauth/google` (`503` khi thiếu `GOOGLE_CLIENT_ID`).
- **Task BE-4 — Hồ sơ cá nhân, Cài đặt, Tải Avatar & Đổi mật khẩu (AUTH-06..AUTH-12):**
  - Cài đặt `update-profile.dto.ts` (kèm validator ngày lịch hợp lệ `YYYY-MM-DD`, regex `HH:mm`, whitelist chặt chẽ), `change-password.dto.ts`, `avatar-storage.service.ts` (kiểm tra magic bytes JPG/PNG/WEBP, ≤ 2 MB, sinh tên an toàn, xóa ảnh cũ), `users.service.ts` và `users.controller.ts`.
  - Đảm bảo `GET /users/me`, `PATCH /users/me`, `POST /users/me/avatar`, `PATCH /users/me/password` luôn lấy `userId` từ `@CurrentUser()` và tuyệt đối không lộ `passwordHash`.
- **Task BE-5 — Unit Test & Integration Test Backend:**
  - Viết và chạy pass `auth.service.spec.ts`, `users.service.spec.ts`, `auth.integration.spec.ts` (Jest + Supertest, chạy hoàn toàn offline không cần SMTP/Google thật).

### 7.3. Task FRONTEND (`apps/web/src/`)
- **Task FE-1 — Zustand Stores & Auth Feature Layer (AUTH-03, AUTH-06, AUTH-10, AUTH-11):**
  - Cài đặt `auth.store.ts` (in-memory), `theme.store.ts` (persist + sync class `dark`), `audio.store.ts` (persist `ttsVoice`, `ttsSpeed`).
  - Cài đặt `auth.api.ts`, `auth.schemas.ts`, `auth.hooks.ts`, `auth.utils.ts`.
  - Kiểm tra/nối callback token & auto-refresh 401 (chống gọi refresh trùng bằng single-flight promise) với `apps/web/src/lib/api-client.ts`.
- **Task FE-2 — Trang Đăng nhập `/login` (AUTH-01, AUTH-02, AUTH-04, AUTH-05):**
  - Xây dựng `LoginForm`, `RegisterForm`, `OtpLoginForm` (kèm bộ đếm cooldown 60s), `GoogleLoginButton` (ẩn/disable theo `GET /auth/providers`) và ghép vào `apps/web/src/app/(auth)/login/page.tsx` theo phong cách vở ghi chép.
  - Nếu người dùng đã đăng nhập mở `/login` → tự điều hướng sang `/home`.
- **Task FE-3 — Bảo vệ Route, Nhắc học & Tích hợp Header (AUTH-03, AUTH-06, AUTH-08, AUTH-09, AUTH-11):**
  - Xây dựng `AuthGuard` (khởi tạo phiên qua `refresh` + `/users/me` + sync 3 store, điều hướng `/login` nếu chưa xác thực), `StudyReminderWatcher`, `ExamCountdownBadge`, `ThemeToggleButton`, `UserMenu`.
  - Nối tối thiểu vào `(dashboard)/layout.tsx` và `components/layout/Header.tsx`.
- **Task FE-4 — Trang Cài đặt `/settings` (AUTH-07, AUTH-08, AUTH-09, AUTH-10, AUTH-11, AUTH-12):**
  - Xây dựng 6 card: `ProfileSettingsCard` (tên + upload ảnh có preview), `ExamGoalSettingsCard` (ngày thi + preview đếm ngược + xóa mục tiêu), `ReminderSettingsCard` (bật/tắt + chọn giờ `HH:mm`), `TtsSettingsCard` (4 giọng + tốc độ `0.75x–2.0x` + nút **Nghe thử** gọi `tts-player`), `ThemeSettingsCard` và `ChangePasswordCard` (ẩn form khi `hasPassword = false`).
  - Ghép vào `apps/web/src/app/(dashboard)/settings/page.tsx` responsive desktop & mobile.
- **Task FE-5 — Unit & Component Test Frontend:**
  - Viết và chạy pass `auth.utils.test.ts`, `login-page.test.tsx`, `settings-page.test.tsx` (Vitest + React Testing Library).

---

## 8. Cách test

### 8.1. Lệnh kiểm tra tự động (Windows PowerShell, tại thư mục `website/`)

```powershell
# Kiểm tra kiểu TypeScript và lint toàn dự án
pnpm typecheck
pnpm lint

# Chạy bộ test Backend cho module AUTH (Jest + Supertest, offline)
pnpm --filter @vocab/api test -- auth

# Chạy bộ test Frontend cho module AUTH (Vitest + RTL, offline)
pnpm --filter @vocab/web test -- auth

# Kiểm tra build production toàn monorepo
pnpm build
```

### 8.2. Ma trận kịch bản kiểm thử bắt buộc (đối chiếu AC AUTH-01 → AUTH-12)

| Nhóm kiểm thử | Ca kiểm thử trọng tâm | Kết quả kỳ vọng |
| :--- | :--- | :--- |
| **AUTH-01 (Register)** | Đăng ký email mới hợp lệ; đăng ký email trùng (khác hoa/thường); mật khẩu < 8 ký tự / tên chỉ có dấu cách | `201` + `Set-Cookie` + không lộ `passwordHash`; `409`; `400` |
| **AUTH-02 (Login)** | Đăng nhập đúng (gồm tài khoản `ADMIN` seed); sai mật khẩu/email; tài khoản có `password_hash = null` | `200` + `role` đúng; `401` thông báo chung; `401 AUTH_PASSWORD_NOT_SET` |
| **AUTH-03 (Session/Guard)** | Gọi `/auth/refresh` khi cookie hợp lệ (kiểm tra rotation: token cũ bị thu hồi); gửi lại token cũ bị thu hồi (reuse detection thu hồi toàn bộ phiên); `/auth/logout` xóa cookie; FE chưa login vào `/settings` bị đẩy về `/login`; đã login vào `/login` đẩy về `/home` | Rotation thành công; reuse trả `401` + thu hồi sạch; logout trả `200`; redirect đúng 2 chiều |
| **AUTH-04 (Email OTP)** | `POST /auth/otp/request` lưu hash + log console; gọi lại trong 60s bị `429`; nhập sai 5 lần bị `401 AUTH_OTP_MAX_ATTEMPTS`; mã quá 5 phút bị `401 AUTH_OTP_EXPIRED`; nhập đúng tạo tài khoản mới (`USER`) & cấp token | Khớp toàn bộ mã trạng thái & không lộ mã OTP trong response body |
| **AUTH-05 (Google OAuth)** | `GOOGLE_CLIENT_ID` trống → `/auth/providers` trả `googleEnabled: false`, gọi trực tiếp API trả `503`; token giả/sai `aud` (mock verifier) → `401`; token hợp lệ (mock verifier) → `200` liên kết hoặc tạo user mới | Không crash khi thiếu cấu hình; xác thực chuẩn khi bật |
| **AUTH-06 (Profile & Sync)** | `GET /users/me` trả đủ trường không có `passwordHash`; user cũ có `display_name` trống được chuẩn hóa không hiển thị `undefined`; `auth/theme/audio` store đồng bộ sau khi tải `/users/me` | Đủ trường, không `undefined`, 3 store khớp server |
| **AUTH-07 (Edit & Avatar)** | `PATCH /users/me` đổi `displayName` 2–60 ký tự; từ chối tên > 60 ký tự và bỏ qua `role: 'ADMIN'` / `coinBalance: 999999`; `POST /users/me/avatar` nhận JPG/PNG/WEBP ≤ 2 MB, từ chối `.svg`/`.exe`/file giả magic bytes/> 2 MB | Cập nhật đúng, file lưu tại `website/uploads/avatars/`, không path traversal, chặn mass-assignment |
| **AUTH-08 (Exam Countdown)** | Lưu `examTargetDate` tương lai / hôm nay / quá khứ / `null`; kiểm tra ngày sai lịch (`2026-02-31`) | Hiển thị `"Còn N ngày"`, `"Hôm nay là ngày thi!"`, `"Đã qua N ngày"`, trạng thái chưa đặt; ngày sai trả `400` |
| **AUTH-09 (Reminder)** | Lưu `reminderTime = "20:30"`, tắt (`null`), gửi `"25:99"` (`400`); kiểm tra logic `shouldTriggerStudyReminder` chỉ kích hoạt tối đa 1 lần/ngày khi `lastStudyDate < hôm nay` | Lưu/tắt chuẩn, validate `400`, không spam nhắc nhiều lần trong ngày |
| **AUTH-10 (TTS Prefs)** | Lưu 4 giọng hợp lệ + tốc độ `[0.75, 2.0]`; từ chối giọng lạ hoặc tốc độ `0.5` / `2.5`; bấm "Nghe thử" gọi `tts-player` (và fallback Web Speech khi offline) | Lưu DB + cập nhật `audio.store.ts`, nghe thử hoạt động |
| **AUTH-11 (Theme)** | Đổi `light` ↔ `dark` cập nhật class `html.dark` ngay lập tức, lưu `localStorage`, gọi `PATCH /users/me`; xóa `localStorage` và đăng nhập lại vẫn áp dụng `dark` từ DB; gửi `theme: "blue"` trả `400` | Đồng bộ 2 chiều ổn định, không nháy sáng |
| **AUTH-12 (Password)** | Đổi mật khẩu thành công → thu hồi refresh token cũ & cấp token mới; sai mật khẩu hiện tại (`401`); mật khẩu mới trùng cũ hoặc < 8 ký tự (`400`) | Đổi mật khẩu an toàn, phiên cũ bị vô hiệu hóa |

### 8.3. Smoke test thủ công (tùy chọn khi chạy server thử)
Nếu cần khởi chạy thử trên Windows, luôn dùng **cổng ngẫu nhiên còn trống** (VD: `PORT=4123` cho API, `PORT=3123` cho Web) và **tắt tiến trình server** ngay sau khi kiểm tra xong.

---

## 9. Rủi ro và Giả định

### 9.1. Rủi ro kỹ thuật & Biện pháp phòng ngừa

| Rủi ro | Mức độ | Biện pháp giảm thiểu |
| :--- | :--- | :--- |
| **Lệch tên cột nhỏ giữa thiết kế `AUTH` và `schema.prisma` do `SETUP` tạo song song** (VD: `isRevoked` vs `revokedAt`, `usedAt` vs `isUsed`) | Trung bình | Dev Backend đọc `apps/api/prisma/schema.prisma` ngay đầu Task BE-1; ưu tiên ánh xạ theo tên trường `SETUP` đã chốt và chỉ bổ sung cột nếu thực sự thiếu chức năng (`attempts`, `email` trên `otp_codes`). |
| **Vòng lặp vô hạn khi auto-refresh `401` hoặc nhiều request đồng thời cùng gọi `/auth/refresh` gây lỗi Reuse Detection giả** | Cao | `api-client.ts` bắt buộc dùng **single-flight promise** (`let refreshPromise: Promise<string \| null> \| null = null`) để mọi request gặp `401` cùng lúc chờ chung 1 lời gọi `/auth/refresh` duy nhất, và không kích hoạt auto-refresh cho chính `/auth/login`, `/auth/register`, `/auth/refresh`. |
| **Chặn Cookie `HttpOnly` giữa `localhost:3000` và `localhost:4000`** | Trung bình | Cả hai cùng là `localhost` (cùng site theo chuẩn trình duyệt) nên `SameSite=Lax` hoạt động ổn định với `credentials: 'include'` và CORS `origin` cụ thể (không dùng `*`). Không bật `Secure: true` khi chạy HTTP local trên Windows. |
| **Upload ảnh đại diện giả mạo MIME hoặc Path Traversal trên Windows** | Cao | Lưu tạm trong RAM (`memoryStorage`), kiểm tra **magic bytes** thực tế trước khi ghi đĩa, tự sinh tên file bằng `<userId>-<timestamp>-<random>.<ext>` và `path.resolve` xác nhận nằm trong `website/uploads/avatars/`. |
| **Lệch ngày (`examTargetDate`, `lastStudyDate`) do múi giờ UTC vs UTC+7 (Việt Nam)** | Trung bình | API trả và nhận định dạng ngày thuần `YYYY-MM-DD` (không kèm giờ UTC); Frontend so sánh ngày theo lịch địa phương (`YYYY-MM-DD`) thay vì `new Date(dateStr)` trực tiếp với UTC midnight. |
| **Thiếu gói `google-auth-library` hoặc `nodemailer` trong `apps/api/package.json` do `SETUP` cài sẵn** | Thấp | `GoogleOAuthVerifier` cài đặt sẵn phương án xác minh JWT RS256 bằng Node.js built-in `crypto` + `fetch` Google JWKS (không phụ thuộc thư viện ngoài); `OtpMailerService` hỗ trợ console local làm mặc định và chỉ dùng SMTP nếu có cấu hình/driver sẵn. |

### 9.2. Giả định đã chốt
1. **Không sửa cấu trúc thư mục và quy ước chung từ `PROJECT.md`:** Toàn bộ mã nguồn thuộc `website/packages/shared`, `website/apps/api/src/modules/auth/`, `website/apps/web/src/{app/(auth)/login, app/(dashboard)/settings, components/auth, features/auth, stores}`.
2. **Tài khoản `ADMIN` mặc định do `SETUP` seed:** Module `AUTH` không tự tạo tài khoản `ADMIN` qua API công khai; mọi đăng ký mới (`/auth/register`, OTP, Google OAuth) luôn có `role = USER`.
3. **Bổ sung endpoint `GET /api/v1/auth/providers`:** Giúp Frontend phát hiện chính xác trạng thái bật/tắt Google OAuth từ Backend mà không cần nhân đôi biến cấu hình.
4. **Cơ chế thu hồi phiên khi đổi mật khẩu (`PATCH /users/me/password`):** Thu hồi toàn bộ `refresh_tokens` hiện có của user và cấp ngay một cặp `accessToken` + `HttpOnly refresh_token` mới cho phiên hiện tại — đảm bảo mọi thiết bị khác bị đăng xuất mà phiên hiện tại của người dùng không bị gián đoạn.
5. **Tách quyền chỉnh sửa ảnh đại diện giữa `AUTH` và `GAMIFICATION`:** `POST /users/me/avatar` cho phép người dùng tải ảnh cá nhân trực tiếp trong `/settings` (lưu tại `website/uploads/avatars/`), còn trang bị avatar mua bằng xu thuộc module `GAMIFICATION` (`/store/items/:id/equip`) cũng cập nhật cùng cột `users.avatar_url`. Khi xóa ảnh avatar cũ trên đĩa, `AvatarStorageService` chỉ xóa tệp có prefix `/uploads/avatars/<userId>-` để không xóa nhầm ảnh mẫu của cửa hàng.
6. **Xác thực JWT dùng chung giữa `SETUP` và `AUTH`:** Payload JWT chuẩn hóa là `{ sub: user.id, email: user.email, role: user.role, type: 'access' }`, và `req.user` (trả ra bởi `JwtStrategy` cho `@CurrentUser()`) là `{ id: payload.sub, email: payload.email, role: payload.role }`.

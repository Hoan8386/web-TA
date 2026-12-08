# 01. Công nghệ sử dụng (Tech Stack — Phiên bản Cá nhân)

Bộ công nghệ gọn nhẹ, dễ chạy local bằng Docker Compose hoặc deploy lên 1 VPS nhỏ, sử dụng **MySQL 8.0+** làm cơ sở dữ liệu chính (không cần cổng thanh toán QR hay hạ tầng billing).

---

## 1. Frontend (Web Application)

| Hạng mục | Công nghệ đề xuất | Lý do lựa chọn |
| :--- | :--- | :--- |
| **Framework** | **Next.js 15+ (App Router)** + TypeScript | Cấu trúc gọn, điều hướng mượt, dễ mở rộng. |
| **Styling & UI** | **Tailwind CSS v4** + **shadcn/ui** + **Lucide Icons** | Dễ làm phong cách "vở ghi chép" (notebook theme), hỗ trợ Dark/Light mode nhất quán. |
| **State Management** | **TanStack Query (React Query)** + **Zustand** | TanStack Query quản lý cache API; Zustand quản lý phiên học (Flashcard, Quiz, Timer, Volume). |
| **Forms & Validation** | **React Hook Form** + **Zod** | Validate form thêm từ, nhập hàng loạt và cài đặt hồ sơ an toàn. |
| **Animation & Game** | **Framer Motion** + **HTML5 Canvas** | Lật thẻ Flashcard mượt và hỗ trợ các mini-game ôn tập. |

---

## 2. Backend (Modular Monolith API)

| Hạng mục | Công nghệ đề xuất | Lý do lựa chọn |
| :--- | :--- | :--- |
| **Framework** | **NestJS (Node.js + TypeScript)** | Chia module rõ ràng, dễ bảo trì từng chức năng (`auth`, `vocabulary`, `roadmaps`, `practice`, `ai-generator`, `gamification`). |
| **ORM** | **Prisma ORM** (hoặc **Drizzle ORM**) với driver `mysql2` | Type-safe với TypeScript, quản lý migration MySQL sạch sẽ. |
| **Authentication** | **JWT (Access + Refresh Token)** + Google OAuth / Email mật khẩu hoặc OTP | Gọn nhẹ cho cá nhân (có thể bật đăng nhập email + password nội bộ nếu chạy local không cần SMTP). |
| **Job Queue** | **BullMQ (trên Redis)** *(tùy chọn)* | Xử lý bất đồng bộ OCR file PDF/Ảnh lớn hoặc tạo audio TTS hàng loạt. Nếu muốn siêu gọn cho 1 người dùng, có thể xử lý trực tiếp trong API. |

---

## 3. Cơ sở dữ liệu & Lưu trữ

### Primary Database: **MySQL 8.0+**
- **Engine:** `InnoDB` (ACID Transaction cho cập nhật SRS và sổ cái xu).
- **Charset / Collation:** `utf8mb4` / `utf8mb4_unicode_ci` (hỗ trợ đầy đủ Tiếng Việt, phiên âm IPA và Emoji).
- **Tối ưu truy vấn:**
  - Composite Index cho SRS: `(user_id, next_review_at, srs_level)`.
  - Full-Text Index cho tìm kiếm từ vựng tiếng Anh / nghĩa tiếng Việt.

### Cache: **Redis 7+** *(tùy chọn cho bản cá nhân)*
- Dùng cho hàng đợi BullMQ (OCR PDF) và cache nhanh; với quy mô 1 người dùng, có thể bỏ qua Redis ở giai đoạn MVP và chạy hoàn toàn trên **Next.js + NestJS + MySQL**.

### Lưu trữ file (Audio TTS, Hình nền, Avatar)
- **Local Disk (`./uploads`)** khi chạy trên máy cá nhân / 1 VPS, hoặc **MinIO / Cloudflare R2** nếu muốn tách storage.
- Cache file audio theo `word + voice` để không gọi lại TTS nhiều lần.

---

## 4. Dịch vụ AI & Phát âm (API Key cá nhân)

| Dịch vụ | Nhà cung cấp đề xuất | Mục đích |
| :--- | :--- | :--- |
| **AI Generation & OCR** | **Google Gemini API** (`gemini-2.5-flash` — có free tier rất hào phóng) hoặc OpenAI API | Sinh từ theo chủ đề, giải nghĩa từ bôi đen theo ngữ cảnh, OCR ảnh/PDF/Word ra JSON. |
| **Text-to-Speech (TTS)** | **Edge TTS** (miễn phí, hỗ trợ giọng Neural *Aria, Andrew, Sonia, Ryan*) hoặc Web Speech API / Azure TTS | Phát âm chuẩn Anh-Anh / Anh-Mỹ, tùy chỉnh tốc độ `0.75x – 2.0x`. |

---

## 5. Triển khai cá nhân (Deployment)
- **Local / VPS:** 1 file `docker-compose.yml` chạy `mysql:8.0`, `api`, `web` (và `redis` nếu dùng queue).
- **Backup MySQL:** Script `mysqldump` định kỳ lưu file `.sql` dự phòng.

# Nền tảng Học Từ Vựng Tiếng Anh Cá Nhân (Personal Vocabulary App)

Tài liệu này tổng hợp kết quả khảo sát từ `luyentu.com` và tinh gọn thành **kiến trúc dự án web học từ vựng dùng cho cá nhân** — **không có hệ thống VIP/PRO, không khóa bộ từ, không thanh toán VietQR/Affiliate**, mở khóa toàn bộ tính năng học tập, SRS và AI với **MySQL 8.0+**.

---

## 1. Mục tiêu sản phẩm

- **Bài toán giải quyết:** Gom toàn bộ quy trình tự học từ vựng (*lộ trình → 6 chế độ luyện tập → ôn tập lặp lại ngắt quãng SRS → tạo từ bằng AI*) vào một web app cá nhân gọn nhẹ, chạy được ngay trên máy cá nhân (Docker) hoặc VPS riêng.
- **Đặc điểm phiên bản cá nhân:**
  - **Không giới hạn:** Không giới hạn số từ lưu trữ, không giới hạn lượt gọi AI theo ngày, mở toàn bộ bộ từ trong lộ trình.
  - **Không thanh toán / không quảng cáo:** Loại bỏ hoàn toàn trang bảng giá, cổng thanh toán QR, gói VIP/PRO và Affiliate.
  - **Giữ trọn trải nghiệm học tập cốt lõi:** SRS (Lv0–Lv5), 6 chế độ luyện tập, AI tạo từ (Chủ đề / Đọc hiểu / OCR Ảnh-PDF), TTS giọng đọc chuẩn, Streak, Heatmap và Cửa hàng xu tự tạo động lực.

---

## 2. Kiến trúc tổng thể (High-Level Architecture)

```mermaid
flowchart LR
    User["Người dùng (Web / Chrome Ext)"] --> FE["Frontend (Next.js App Router + Tailwind)"]
    FE --> API["Backend API (NestJS Modular Monolith)"]

    API --> MySQL[("MySQL 8.0+ (Primary DB)")]
    API --> Redis[("Redis (Cache, OTP, Job Queue)")]
    API --> Storage[("Local / Cloudflare R2 / MinIO (Audio TTS, OCR)")]

    API --> Queue["Worker (BullMQ)"]
    Queue --> AI["AI Service (Gemini / OpenAI - OCR & Gen)"]
    Queue --> TTS["TTS Service (Edge / Azure Neural Voices)"]
```

---

## 3. Danh mục tài liệu trong thư mục `E:\TA\web`

| File | Nội dung chính |
| :--- | :--- |
| [docs/01-tech-stack.md](docs/01-tech-stack.md) | Công nghệ Frontend, Backend, **MySQL 8.0+**, Redis, AI/OCR, TTS tối ưu cho triển khai cá nhân. |
| [docs/02-modules-breakdown.md](docs/02-modules-breakdown.md) | Phân rã chi tiết **7 module chức năng** (đã lược bỏ Billing/VIP/QR/Affiliate). |
| [docs/03-architecture-and-folder-structure.md](docs/03-architecture-and-folder-structure.md) | Kiến trúc Modular Monolith, cấu trúc thư mục mã nguồn và luồng dữ liệu SRS / AI OCR. |
| [docs/04-api-design.md](docs/04-api-design.md) | Đặc tả REST API cho 7 module (không cần guard PRO/VIP). |
| [database/schema.sql](database/schema.sql) | Script **SQL MySQL 8.0+** gọn sạch, đã bỏ toàn bộ bảng thanh toán, gói cước và affiliate. |

---

## 4. Tóm tắt 7 Module cốt lõi

1. **Auth & Hồ sơ cá nhân (`auth`)**: Đăng nhập Google / Email OTP (hoặc tài khoản cá nhân), cài đặt ngày thi mục tiêu, giờ nhắc học, giọng đọc TTS.
2. **Quản lý Từ vựng & Bộ từ (`vocabulary`)**: Thư mục, bộ từ cá nhân không giới hạn, bảng từ (IPA, từ loại, nghĩa, ví dụ song ngữ, audio), nhập hàng loạt.
3. **Lộ trình học (`roadmaps`)**: Tổ chức lộ trình ôn thi (IELTS, TOEIC, THPT, SAT...), ghim lộ trình, mở toàn bộ deck không khóa.
4. **Luyện tập & SRS (`practice`, `srs`)**: Thuật toán lặp lại ngắt quãng Lv0–Lv5, 6 chế độ luyện tập (Flashcard, Quiz, Listening, Typing, Matching, Mixed/Arcade) và lịch sử học.
5. **AI Tạo từ & OCR (`ai-generator`)**: Tạo từ theo chủ đề, bôi đen từ trong bài đọc hiểu, trích xuất từ từ Ảnh/PDF/Word không giới hạn lượt.
6. **Gamification & Cửa hàng (`gamification`)**: Tích xu, chuỗi ngày học (Streak), biểu đồ nhiệt 365 ngày (Heatmap), đổi Avatar/Hình nền tự thưởng, Bảng xếp hạng (nếu chia sẻ bạn bè).
7. **Quản trị nội dung (`admin`)**: Tự thêm/sửa lộ trình, import bộ từ chuẩn, sao lưu dữ liệu.

# 02. Phân rã chi tiết theo từng Module (Phiên bản Cá nhân)

Hệ thống gồm **7 module cốt lõi**, đã loại bỏ hoàn toàn các phần thương mại hóa (VIP/PRO, Paywall khóa deck, giới hạn từ, giới hạn AI, thanh toán VietQR, Affiliate).

---

## Module 1: Xác thực & Hồ sơ cá nhân (`auth`)
**Mục tiêu:** Bảo vệ dữ liệu học tập cá nhân và lưu cấu hình học tập.

- **Đăng nhập:** Hỗ trợ Email/Password (tiện chạy local), Email OTP hoặc Google OAuth.
- **Hồ sơ & Cài đặt:**
  - Tên hiển thị (xử lý chuẩn, không lỗi `undefined`), ảnh đại diện.
  - **Ngày thi mục tiêu** (hiển thị đếm ngược trên header).
  - **Nhắc nhở học từ** theo khung giờ cá nhân.
  - **Cài đặt phát âm (TTS):** Chọn giọng (*Aria, Andrew, Sonia, Ryan*) và tốc độ đọc (`0.75x – 2.0x`).
  - Chuyển đổi giao diện Sáng / Tối (`Light / Dark mode`).

---

## Module 2: Quản lý Từ vựng & Bộ từ (`vocabulary`)
**Mục tiêu:** Lưu trữ và tổ chức toàn bộ kho từ vựng cá nhân không giới hạn.

- **Cấu trúc phân cấp:** `Folder (Thư mục)` → `Deck (Bộ từ vựng)` → `Word (Từ vựng)`.
- **Thông tin mỗi từ vựng:**
  - `term` (từ tiếng Anh), `ipa` (phiên âm), `part_of_speech` (từ loại), `meaning` (nghĩa tiếng Việt), `example_en`, `example_vi`, `audio_url`, `image_url`, `note` (ghi chú cá nhân).
- **Tính năng:**
  - Tạo/sửa/xóa Thư mục & Bộ từ không giới hạn số lượng.
  - Thêm từ đơn lẻ hoặc **nhập hàng loạt (Bulk Add / CSV / JSON / Paste)**.
  - Bảng từ vựng: tìm kiếm Full-Text, lọc theo trạng thái (`Tất cả`, `Đã thuộc`, `Chưa thuộc`), đánh dấu thuộc thủ công, bấm nghe phát âm.
  - Hỗ trợ lưu từ nhanh từ Chrome Extension (tùy chọn mở rộng).

---

## Module 3: Lộ trình học (`roadmaps`)
**Mục tiêu:** Gom các bộ từ theo mục tiêu ôn thi hoặc chủ đề dài hạn (IELTS, TOEIC, THPT, Chuyên ngành...).

- **Phân loại:** Theo level (A1–C2), IELTS, TOEIC, SAT, Chuyên ngành, Giao tiếp...
- **Cấu trúc:** Một lộ trình gồm nhiều `Deck` sắp xếp theo thứ tự (`sort_order`). **Toàn bộ Deck đều mở sẵn 100%**, không khóa.
- **Tính năng:** Ghim lộ trình đang học lên đầu Dashboard (`/home`), thanh hiển thị `%` tiến độ đã thuộc và nút mở nhanh **Ôn tập SRS** cho toàn bộ lộ trình.

---

## Module 4: Hệ thống Luyện tập & Thuật toán SRS (`practice`, `srs`)
**Mục tiêu:** Cốt lõi giúp nhớ từ lâu bằng lặp lại ngắt quãng và đa dạng hình thức ôn.

- **Thuật toán SRS (Lv0 – Lv5):**
  - Theo dõi trạng thái từng từ trong `user_word_progress`:
    - `Lv0`: Mới học / Quên → ôn lại ngay.
    - `Lv1`: 1 ngày · `Lv2`: 3 ngày · `Lv3`: 7 ngày · `Lv4`: 14 ngày · `Lv5`: 30 ngày (Đã thuộc vững).
  - Modal **Ôn tập SRS:** Xem phân bổ số từ ở từng level, lọc từ đến hạn ôn (`next_review_at <= NOW()`), chọn chế độ luyện theo từng level.
- **6 Chế độ luyện tập + Tùy chỉnh phiên học:**
  - Lọc trước khi học: Trạng thái (`Chưa thuộc` / `Đã thuộc` / `Tất cả`), số lượng từ (`10`, `20`, `30`, `Tất cả`), thứ tự (`Ngẫu nhiên` / `Theo danh sách`).
  - **1. Flashcard (`+5 xu`):** Lật thẻ, phím tắt (`Space`, `Ctrl+←/→`, `Ctrl+S`), đổi chiều `EN→VN` / `VN→EN`, ô gõ kiểm tra nghĩa nhanh.
  - **2. Quiz / Trắc nghiệm (`+10 xu`, 30s):** Chọn 1 trong 4 đáp án.
  - **3. Listening / Nghe viết (`+15 xu`, 30s):** Nghe audio và gõ từ.
  - **4. Typing / Gõ từ vựng (`+10 xu`, 30s):** Nhìn nghĩa & gợi ý, gõ từ tiếng Anh.
  - **5. Matching / Ghép cặp (`+10 xu`):** Nối từ với nghĩa.
  - **6. Đặc biệt / Mixed & Arcade (`+20 xu`):** Trộn ngẫu nhiên các chế độ, ghép câu và mini-game ôn từ.
- **Lịch sử phiên học (`practice_sessions`):** Theo dõi độ chính xác, thời gian học và số từ đã ôn.

---

## Module 5: AI Tạo từ & Trích xuất OCR (`ai-generator`)
**Mục tiêu:** Tự động soạn bộ từ vựng nhanh bằng API Key cá nhân (không giới hạn lượt/ngày).

- **3 Chế độ nhập liệu:**
  1. **Theo chủ đề / Đoạn văn:** Nhập chủ đề (ví dụ *"IELTS Environment Band 7.5"*) hoặc dán đoạn văn → AI sinh danh sách từ kèm IPA, từ loại, nghĩa và ví dụ song ngữ.
  2. **Đọc hiểu (Highlight):** Dán bài đọc tiếng Anh, bôi đen các từ/cụm từ chưa biết → AI giải nghĩa đúng ngữ cảnh bài đọc.
  3. **Ảnh / File (OCR):** Dán ảnh (`Ctrl+V`) hoặc upload `JPG/PNG/PDF/DOCX` → AI bóc tách từ vựng tự động.
- **Xem trước & Lưu:** Cho chỉnh sửa hoặc bỏ chọn từ trước khi lưu hàng loạt vào Deck đích.

---

## Module 6: Gamification & Cửa hàng tự thưởng (`gamification`, `store`)
**Mục tiêu:** Tạo động lực duy trì thói quen học hàng ngày.

- **Xu (`coins`):** Tự động cộng sau mỗi phiên luyện tập và mốc Streak.
- **Streak & Heatmap:** Đếm chuỗi ngày học liên tục (hiển thị 7 ngày trên Dashboard) + biểu đồ nhiệt hoạt động 365 ngày kiểu GitHub.
- **Cửa hàng cá nhân (`/store`):** Dùng xu tích lũy để mở khóa Avatar, Hình nền truyền cảm hứng (hình nền mục tiêu trường Đại học, góc học tập...) hoặc tải ảnh đại diện/hình nền tùy chỉnh.

---

## Module 7: Quản trị nội dung & Sao lưu (`admin`)
**Mục tiêu:** Tự quản lý dữ liệu học liệu của chính mình.

- Thêm/sửa/xóa Lộ trình, Bộ từ chuẩn, vật phẩm trong Cửa hàng.
- Export / Import toàn bộ bộ từ cá nhân (CSV/JSON) để dễ dàng sao lưu hoặc chuyển dữ liệu.

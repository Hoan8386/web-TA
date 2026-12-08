# 04. Thiết kế REST API theo từng Module (Phiên bản Cá nhân)

- **Base URL:** `/api/v1`
- **Authentication:** `Authorization: Bearer <access_token>` (Refresh Token qua `HttpOnly Cookie`).
- **Không có Paywall / VIP Guard / AI Quota Guard:** Toàn bộ tính năng và bộ từ đều mở đầy đủ cho tài khoản cá nhân.
- **Chuẩn Response:**
```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 100 }
}
```

---

## 1. Auth & Profile (`/auth`, `/users`)
| Method | Endpoint | Mô tả | Guard |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Đăng nhập bằng Email + Password (tiện chạy local) | Public |
| `POST` | `/auth/otp/request` | *(Tùy chọn)* Gửi mã OTP 6 số về email | Public |
| `POST` | `/auth/otp/verify` | *(Tùy chọn)* Xác thực OTP → cấp Token | Public |
| `POST` | `/auth/oauth/google` | *(Tùy chọn)* Đăng nhập bằng Google | Public |
| `GET` | `/users/me` | Lấy hồ sơ, số xu, streak, ngày thi mục tiêu, cài đặt TTS | Auth |
| `PATCH` | `/users/me` | Cập nhật tên hiển thị, ngày thi mục tiêu, giờ nhắc học, giọng & tốc độ TTS | Auth |

## 2. Vocabulary, Folders & Decks (`/folders`, `/decks`, `/words`)
| Method | Endpoint | Mô tả | Guard |
| :--- | :--- | :--- | :--- |
| `GET` | `/folders` | Danh sách thư mục cá nhân | Auth |
| `POST` | `/folders` | Tạo thư mục mới | Auth |
| `GET` | `/decks/:deckId` | Chi tiết bộ từ + danh sách từ (phân trang, tìm kiếm, lọc thuộc/chưa thuộc) | Auth |
| `POST` | `/decks` | Tạo bộ từ cá nhân | Auth |
| `POST` | `/decks/:deckId/words/bulk` | Thêm nhiều từ hàng loạt (không giới hạn số lượng) | Auth |
| `PATCH` | `/words/:wordId` | Sửa nội dung từ vựng / ghi chú | Auth |
| `PATCH` | `/words/:wordId/mastery` | Đánh dấu thủ công `Đã thuộc` / `Chưa thuộc` | Auth |
| `DELETE` | `/words/:wordId` | Xóa từ vựng | Auth |

## 3. Roadmaps (`/roadmaps`)
| Method | Endpoint | Mô tả | Guard |
| :--- | :--- | :--- | :--- |
| `GET` | `/roadmaps` | Danh sách lộ trình (`category=...`, `search=...`) kèm tiến độ `%` | Auth |
| `GET` | `/roadmaps/:slug` | Chi tiết lộ trình & toàn bộ deck con (mở khóa 100%) | Auth |
| `POST` | `/roadmaps/:id/pin` | Ghim / bỏ ghim lộ trình lên Dashboard | Auth |

## 4. Practice & SRS (`/practice`, `/srs`)
| Method | Endpoint | Mô tả | Guard |
| :--- | :--- | :--- | :--- |
| `GET` | `/srs/summary` | Thống kê phân bổ từ theo cấp độ `Lv0 – Lv5` & số từ đến hạn ôn (`due_count`) | Auth |
| `POST` | `/practice/sessions/start` | Khởi tạo phiên học (mode, deckId/roadmapId, filter status, limit, order) | Auth |
| `POST` | `/practice/sessions/:id/finish` | Nộp kết quả phiên học → cập nhật SRS, tính xu, streak, heatmap | Auth |
| `GET` | `/practice/history` | Lịch sử các phiên luyện tập gần đây | Auth |

## 5. AI Generator (`/ai`)
| Method | Endpoint | Mô tả | Guard |
| :--- | :--- | :--- | :--- |
| `POST` | `/ai/generate-topic` | Sinh từ vựng theo chủ đề hoặc trích xuất từ đoạn văn | Auth |
| `POST` | `/ai/extract-highlight` | Tra nghĩa & ví dụ theo ngữ cảnh cho các từ bôi đen trong bài đọc | Auth |
| `POST` | `/ai/extract-file` | Upload ảnh / PDF / DOCX → OCR trích xuất từ vựng | Auth |
| `GET` | `/ai/jobs/:jobId` | Kiểm tra trạng thái & lấy danh sách từ AI trích xuất để Preview | Auth |

## 6. Gamification & Store (`/gamification`, `/store`)
| Method | Endpoint | Mô tả | Guard |
| :--- | :--- | :--- | :--- |
| `GET` | `/gamification/dashboard` | Thống kê tổng (Tổng từ, Đã thuộc, Chưa thuộc, Tiến độ %), Streak 7 ngày | Auth |
| `GET` | `/gamification/heatmap` | Dữ liệu biểu đồ nhiệt hoạt động 365 ngày | Auth |
| `GET` | `/store/items` | Danh sách vật phẩm (`avatar`, `wallpaper`, `special`) + trạng thái sở hữu | Auth |
| `POST` | `/store/items/:id/purchase` | Đổi vật phẩm bằng xu học tập (MySQL Transaction) | Auth |
| `POST` | `/store/items/:id/equip` | Trang bị avatar / hình nền đã mở khóa | Auth |

## 7. Quản trị nội dung & Sao lưu (`/admin`)
| Method | Endpoint | Mô tả | Guard |
| :--- | :--- | :--- | :--- |
| `POST` | `/admin/roadmaps` | Tạo / Cập nhật lộ trình & import bộ từ chuẩn | Admin |
| `POST` | `/admin/store/items` | Thêm vật phẩm / hình nền mới vào Cửa hàng | Admin |
| `GET` | `/admin/export` | Export toàn bộ bộ từ & tiến độ cá nhân ra JSON/CSV để sao lưu | Auth |

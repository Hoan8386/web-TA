# Thiết kế Kiến trúc & Kỹ thuật — Module VOCAB (Quản lý Từ vựng, Bộ từ & Phát âm TTS)

> **Tham chiếu:** `.ai-team/PROJECT.md`, `.ai-team/stories/VOCAB.md`, `.ai-team/design/SETUP.md`, `.ai-team/design/AUTH.md`, `docs/02-modules-breakdown.md` – `docs/04-api-design.md`.
> **Phạm vi mã nguồn:** Toàn bộ mã nguồn nằm trong `website/` (`packages/shared`, `apps/api/src/modules/vocabulary/`, `apps/web/src/`). Không có yếu tố thương mại hóa (không VIP/PRO, không khóa bộ từ hệ thống, không giới hạn số lượng thư mục/bộ từ/từ vựng).

---

## 1. Tổng quan giải pháp

Module **VOCAB** cung cấp toàn bộ hệ thống quản lý kho từ vựng cá nhân phân cấp không giới hạn và dịch vụ phát âm chuẩn Anh-Anh / Anh-Mỹ cho **Personal Vocabulary App**:

- **Phân cấp tổ chức không giới hạn (`Folder → Deck → Word`):**
  - Người dùng tạo/sửa/xóa **Thư mục (`folders`)**, **Bộ từ cá nhân (`decks`, `is_system = false`)** và **Từ vựng (`words`)** không giới hạn số lượng.
  - Xóa thư mục luôn an toàn: tự động chuyển `folder_id = null` ("Chưa phân thư mục") cho các bộ từ con thay vì xóa dây chuyền.
  - Bộ từ hệ thống thuộc lộ trình (`is_system = true`) luôn **mở khóa 100%** để người dùng xem toàn bộ từ, tìm kiếm/lọc, nghe TTS, đánh dấu thuộc trên tiến độ cá nhân và bắt đầu luyện tập, nhưng bị bảo vệ tuyệt đối trước các thao tác sửa/xóa từ phía người học (`403 Forbidden`).
- **Tìm kiếm Full-Text đa ngôn ngữ & Lọc thông minh:**
  - Khai thác `FULLTEXT INDEX ft_words_term_meaning (term, meaning)` trên MySQL 8.0 (`InnoDB`, `utf8mb4_unicode_ci`) ở `BOOLEAN MODE` cho truy vấn tốc độ cao, kết hợp tự động fallback sang truy vấn `LIKE` có tham số hóa (parameterized) cho từ khóa có token ngắn `< 3` ký tự (ví dụ `"go"`, `"in"`, `"bền bỉ"` do `innodb_ft_min_token_size = 3`) hoặc khi tìm chuỗi con giữa từ.
  - Hỗ trợ lọc theo trạng thái (`ALL` | `MASTERED` | `UNLEARNED`), thư mục, bộ từ, bao gồm tùy chọn xem từ hệ thống đã học (`includeSystem=true`) tại trang Kho từ tổng `/words`.
- **Nhập từ hàng loạt (Bulk Add) & Tích hợp mở rộng:**
  - Hỗ trợ 3 định dạng nhập liệu trên UI: **Dán văn bản (Paste)** với dấu phân tách tùy chọn (`Tab`, `-`, `|`, `,`), **CSV UTF-8** (hỗ trợ RFC 4180 và BOM) và **JSON**, kèm bảng xem trước, báo lỗi từng dòng và tùy chọn xử lý trùng lặp (`skip` mặc định | `overwrite` | `allow`).
  - API `POST /api/v1/decks/:deckId/words/bulk` chấp nhận tối đa `500` từ/request trong transaction; nếu người dùng nhập tệp lớn hơn 500 từ, Frontend tự chia thành nhiều batch tuần tự (tổng kho từ không giới hạn). Endpoint này cũng là hợp đồng chuẩn dùng chung cho module `AI_GEN` và tiện ích Chrome Extension mở rộng về sau.
- **Đánh dấu thuộc thủ công đồng bộ SRS:**
  - Cho phép bật/tắt trạng thái `Đã thuộc` / `Chưa thuộc` trên cả từ cá nhân lẫn từ thuộc bộ từ hệ thống, lưu độc lập theo từng tài khoản trong `user_word_progress` (`MASTERED` ↔ `srs_level = 5, next_review_at = NOW() + 30d`; `UNLEARNED` ↔ `srs_level = 0, next_review_at = NOW()`). Không cộng xu hay tác động Streak/Heatmap.
- **Phát âm Edge Neural TTS kèm Cache cục bộ & Fallback Web Speech API:**
  - Backend tích hợp `msedge-tts` qua adapter tách biệt (`TtsProvider`) hỗ trợ 4 giọng chuẩn (*Aria, Andrew, Sonia, Ryan*) và tốc độ `0.75x – 2.0x`, lưu tệp MP3 theo mã băm `SHA-256(normalizedText|voice|speed)` tại `website/uploads/tts/<hash>.mp3` với cơ chế single-flight chống ghi trùng đồng thời và ghi file nguyên tử (`.tmp` → rename).
  - Hỗ trợ chế độ `TTS_MOCK=true` (và mock provider trong Jest) để kiểm thử hoàn toàn offline.
  - Frontend sử dụng `tts-player.ts` kết hợp `audio.store.ts`: dừng tức thì âm thanh cũ khi bấm nút loa mới, tự động fallback sang `window.speechSynthesis` khi mất mạng hoặc API lỗi `502`/`503`, và hiển thị toast nhẹ nếu trình duyệt cũng không hỗ trợ.

---

## 2. Data model (Bảng, trường, quan hệ)

Module **VOCAB** sử dụng trực tiếp **4 bảng chính** (và đọc thông tin tham chiếu từ `roadmaps`) đã được định nghĩa hoàn chỉnh trong `website/database/schema.sql` và `website/apps/api/prisma/schema.prisma` của module `SETUP` (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`). **Không cần thêm bảng hay sửa cột mới.**

### 2.1. Chi tiết các bảng tham gia

#### 1. `folders` (Prisma: `Folder`) — Quyền ghi: `VOCAB`
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Index | Ghi chú nghiệp vụ VOCAB |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK`, UUID v4 | Định danh thư mục |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `CASCADE` | Chủ sở hữu thư mục |
| `name` | `name` | `VARCHAR(120)` | `NOT NULL` | API validate sau trim `1..100` ký tự |
| `icon` | `icon` | `VARCHAR(64)` | `NULL` | Tên icon Lucide / emoji (API validate `≤ 50`) |
| `color` | `color` | `VARCHAR(32)` | `NULL` | Mã màu hex/token (API validate `≤ 30`) |
| `sort_order` | `sortOrder` | `INT` | `NOT NULL DEFAULT 0` | Số nguyên `≥ 0`, dùng sắp xếp danh sách |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL` | Sắp xếp phụ `sortOrder ASC, createdAt ASC` |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL` | Cập nhật tự động |

- **Index có sẵn:** `idx_folders_user_sort (user_id, sort_order)`.

#### 2. `decks` (Prisma: `Deck`) — Quyền ghi: `VOCAB` (với `is_system = false`), `ADMIN` (với `is_system = true`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Index | Ghi chú nghiệp vụ VOCAB |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK`, UUID v4 | Định danh bộ từ |
| `user_id` | `userId` | `VARCHAR(36)` | `NULL`, FK → `users.id` `CASCADE` | Với bộ từ cá nhân luôn là `currentUser.id` |
| `folder_id` | `folderId` | `VARCHAR(36)` | `NULL`, FK → `folders.id` `SET NULL` | Tự về `NULL` khi xóa thư mục |
| `roadmap_id` | `roadmapId` | `VARCHAR(36)` | `NULL`, FK → `roadmaps.id` `SET NULL` | Khác `NULL` với bộ từ thuộc lộ trình |
| `title` | `title` | `VARCHAR(200)` | `NOT NULL` | API validate sau trim `1..150` ký tự |
| `description` | `description` | `TEXT` | `NULL` | API validate `≤ 1000` ký tự |
| `cover_image` | `coverImage` | `VARCHAR(500)` | `NULL` | Chỉ chấp nhận `http://`, `https://` hoặc `/uploads/...` |
| `sort_order` | `sortOrder` | `INT` | `NOT NULL DEFAULT 0` | Số nguyên `≥ 0` |
| `is_system` | `isSystem` | `TINYINT(1)` | `NOT NULL DEFAULT 0` | `0`: cá nhân (CRUD); `1`: hệ thống (đọc 100%, cấm sửa/xóa bởi VOCAB) |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL` | |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL` | |

- **Indexes có sẵn:** `idx_decks_user_folder_sort (user_id, folder_id, sort_order)`, `idx_decks_roadmap_sort (roadmap_id, sort_order)`.

#### 3. `words` (Prisma: `Word`) — Quyền ghi: `VOCAB` (trên deck `is_system = false`), `ADMIN` (trên deck `is_system = true`)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Index | Ghi chú nghiệp vụ VOCAB |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK`, UUID v4 | Định danh từ vựng |
| `deck_id` | `deckId` | `VARCHAR(36)` | `NOT NULL`, FK → `decks.id` `CASCADE` | Xóa deck tự động xóa từ |
| `term` | `term` | `VARCHAR(200)` | `NOT NULL` | API validate sau trim `1..150` ký tự |
| `ipa` | `ipa` | `VARCHAR(120)` | `NULL` | API validate `≤ 120` ký tự (khớp độ dài cột MySQL) |
| `part_of_speech` | `partOfSpeech` | `VARCHAR(50)` | `NULL` | Gợi ý `noun/verb/adj/adv/phrase/prep/conj/idiom/other`, cho phép nhập tự do `≤ 50` |
| `meaning` | `meaning` | `VARCHAR(500)` | `NOT NULL` | API validate sau trim `1..500` ký tự |
| `example_en` | `exampleEn` | `TEXT` | `NULL` | API validate `≤ 1000` ký tự |
| `example_vi` | `exampleVi` | `TEXT` | `NULL` | API validate `≤ 1000` ký tự |
| `audio_url` | `audioUrl` | `VARCHAR(500)` | `NULL` | `/uploads/tts/<hash>.mp3` hoặc URL hợp lệ; tự xóa rỗng khi `term` thay đổi nếu là cache `/uploads/tts/` |
| `image_url` | `imageUrl` | `VARCHAR(500)` | `NULL` | Chỉ chấp nhận `http://`, `https://` hoặc `/uploads/...` (`≤ 500`) |
| `note` | `note` | `TEXT` | `NULL` | Ghi chú cá nhân (`≤ 2000` ký tự) |
| `sort_order` | `sortOrder` | `INT` | `NOT NULL DEFAULT 0` | Thứ tự trong bộ từ |
| `created_at` | `createdAt` | `DATETIME(3)` | `NOT NULL` | |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL` | |

- **Indexes có sẵn:** `idx_words_deck_sort (deck_id, sort_order)`, **`FULLTEXT INDEX ft_words_term_meaning (term, meaning)`**.

#### 4. `user_word_progress` (Prisma: `UserWordProgress`) — Quyền ghi: `VOCAB` (đánh dấu thủ công) & `SRS_PRACTICE` (phiên học)
| Cột SQL | Field Prisma | Kiểu MySQL | Ràng buộc / Index | Ghi chú nghiệp vụ VOCAB |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `VARCHAR(36)` | `PK`, UUID v4 | |
| `user_id` | `userId` | `VARCHAR(36)` | `NOT NULL`, FK → `users.id` `CASCADE` | Độc lập theo từng người dùng |
| `word_id` | `wordId` | `VARCHAR(36)` | `NOT NULL`, FK → `words.id` `CASCADE` | Xóa từ tự động xóa tiến độ |
| `srs_level` | `srsLevel` | `TINYINT` | `NOT NULL DEFAULT 0` (`0..5`) | `5` khi đánh dấu thuộc thủ công; `0` khi bỏ đánh dấu |
| `mastery_status` | `masteryStatus` | `ENUM('UNLEARNED','LEARNING','MASTERED')` | `NOT NULL DEFAULT 'UNLEARNED'` | Dùng cho bộ lọc và thống kê tiến độ bộ từ |
| `is_manual_mastered` | `isManualMastered` | `TINYINT(1)` | `NOT NULL DEFAULT 0` | `1` khi người dùng đánh dấu thủ công |
| `correct_count` | `correctCount` | `INT` | `NOT NULL DEFAULT 0` | Giữ nguyên khi đánh dấu thủ công |
| `wrong_count` | `wrongCount` | `INT` | `NOT NULL DEFAULT 0` | Giữ nguyên khi đánh dấu thủ công |
| `last_reviewed_at` | `lastReviewedAt` | `DATETIME(3)` | `NULL` | Cập nhật `NOW()` khi đánh dấu thuộc |
| `next_review_at` | `nextReviewAt` | `DATETIME(3)` | `NULL` | `NOW() + 30 ngày` khi thuộc; `NOW()` khi bỏ thuộc |
| `updated_at` | `updatedAt` | `DATETIME(3)` | `NOT NULL` | |

- **Constraints & Indexes có sẵn:** `UNIQUE uq_user_word_progress_user_word (user_id, word_id)`, `idx_user_word_progress_srs (user_id, next_review_at, srs_level)`, `idx_user_word_progress_mastery (user_id, mastery_status)`.

### 2.2. Sơ đồ quan hệ thực thể (ER Diagram — phạm vi VOCAB)

```mermaid
erDiagram
    users ||--o{ folders : "owns (CASCADE)"
    users ||--o{ decks : "owns personal (CASCADE)"
    folders ||--o{ decks : "groups (SET NULL)"
    roadmaps ||--o{ decks : "contains system (SET NULL)"
    decks ||--o{ words : "contains (CASCADE)"
    users ||--o{ user_word_progress : "tracks (CASCADE)"
    words ||--o{ user_word_progress : "progress per user (CASCADE)"
```

---

## 3. Thiết kế API (`/api/v1`)

Mọi endpoint trong module **VOCAB** đều yêu cầu xác thực JWT (`JwtAuthGuard` toàn cục từ `SETUP`), tuân thủ chuẩn JSON `camelCase` và wrapper `{ success: true, data, meta? }` / `{ success: false, error: { code, message, details? } }`.

### 3.1. Tổng hợp danh sách Endpoint (17 endpoints)

| # | Method | Path | Mô tả | Status thành công |
| :- | :--- | :--- | :--- | :--- |
| 1 | `GET` | `/api/v1/folders` | Danh sách thư mục cá nhân kèm `deckCount` | `200` |
| 2 | `POST` | `/api/v1/folders` | Tạo thư mục cá nhân mới (không giới hạn) | `201` |
| 3 | `PATCH` | `/api/v1/folders/:folderId` | Cập nhật tên, icon, màu, thứ tự thư mục | `200` |
| 4 | `DELETE` | `/api/v1/folders/:folderId` | Xóa thư mục an toàn (chuyển deck con về `folderId = null`) | `200` |
| 5 | `GET` | `/api/v1/decks` | Danh sách bộ từ cá nhân phân trang kèm thống kê tiến độ | `200` |
| 6 | `POST` | `/api/v1/decks` | Tạo bộ từ cá nhân mới (không giới hạn) | `201` |
| 7 | `GET` | `/api/v1/decks/:deckId` | Chi tiết bộ từ (cá nhân hoặc hệ thống mở 100%) + bảng từ phân trang/tìm kiếm/lọc | `200` |
| 8 | `PATCH` | `/api/v1/decks/:deckId` | Sửa thông tin hoặc di chuyển bộ từ cá nhân sang thư mục khác | `200` |
| 9 | `DELETE` | `/api/v1/decks/:deckId` | Xóa bộ từ cá nhân cùng từ vựng bên trong | `200` |
| 10 | `POST` | `/api/v1/decks/:deckId/words` | Thêm từ vựng đơn lẻ vào bộ từ cá nhân | `201` |
| 11 | `POST` | `/api/v1/decks/:deckId/words/bulk` | Nhập hàng loạt từ vựng (tối đa 500 từ/request, hỗ trợ `skip/overwrite/allow`) | `201` |
| 12 | `DELETE` | `/api/v1/decks/:deckId/words/bulk` | Xóa hàng loạt nhiều từ đã chọn trong bộ từ cá nhân | `200` |
| 13 | `GET` | `/api/v1/words` | Kho từ vựng tổng hợp (tìm kiếm Full-Text, lọc folder/deck/status/includeSystem) | `200` |
| 14 | `PATCH` | `/api/v1/words/:wordId` | Chỉnh sửa nội dung & ghi chú của từ cá nhân | `200` |
| 15 | `DELETE` | `/api/v1/words/:wordId` | Xóa từ vựng đơn lẻ khỏi bộ từ cá nhân | `200` |
| 16 | `PATCH` | `/api/v1/words/:wordId/mastery` | Đánh dấu thủ công `Đã thuộc` / `Chưa thuộc` (cả từ cá nhân và hệ thống) | `200` |
| 17 | `POST` | `/api/v1/tts/synthesize` | Sinh/lấy cache MP3 Edge Neural TTS cho từ hoặc câu ví dụ | `200` |

### 3.2. Chi tiết Request / Response / Mã lỗi từng nhóm

#### Nhóm A — Quản lý Thư mục (`/api/v1/folders`)

##### 1. `GET /api/v1/folders`
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "11111111-1111-4111-8111-111111111111",
        "name": "IELTS Reading",
        "icon": "book-open",
        "color": "#2563EB",
        "sortOrder": 0,
        "deckCount": 4,
        "createdAt": "2026-12-08T10:00:00.000Z",
        "updatedAt": "2026-12-08T10:00:00.000Z"
      }
    ]
  }
  ```
- **Sắp xếp:** `sortOrder ASC, createdAt ASC`. Chỉ đếm bộ từ cá nhân (`is_system = false, user_id = currentUser.id`).
- **Mã lỗi:** `401 UNAUTHORIZED`.

##### 2. `POST /api/v1/folders`
- **Request Body:**
  ```json
  {
    "name": "IELTS Reading",
    "icon": "book-open",
    "color": "#2563EB",
    "sortOrder": 0
  }
  ```
- **Validate:** `name` string bắt buộc (`1..100` sau trim); `icon` optional (`≤ 50`); `color` optional (`≤ 30`); `sortOrder` optional int `≥ 0` (mặc định `max(sortOrder) + 1` hoặc `0`).
- **Response `201`:** `{ success: true, data: FolderItem }` (`deckCount: 0`).
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

##### 3. `PATCH /api/v1/folders/:folderId`
- **Request Body:** (tất cả optional) `{ "name"?: string, "icon"?: string | null, "color"?: string | null, "sortOrder"?: number }`.
- **Response `200`:** `{ success: true, data: FolderItem }`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (không tồn tại hoặc thuộc người khác).

##### 4. `DELETE /api/v1/folders/:folderId`
- **Hành vi:** Trong `prisma.$transaction`, cập nhật `decks.folder_id = null` cho mọi deck thuộc `folderId` của user hiện tại, sau đó xóa bản ghi `folders`.
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "deleted": true,
      "id": "11111111-1111-4111-8111-111111111111",
      "unassignedDecksCount": 4
    }
  }
  ```
- **Mã lỗi:** `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

#### Nhóm B — Quản lý Bộ từ (`/api/v1/decks`)

##### 5. `GET /api/v1/decks`
- **Query Params:**
  - `folderId` (optional UUID): lọc bộ từ trong một thư mục cụ thể.
  - `unassigned` (optional boolean: `true`/`false`): khi `true`, lọc các bộ từ có `folder_id IS NULL`.
  - `search` (optional string): tìm theo `title` hoặc `description`.
  - `page` (optional int `≥ 1`, mặc định `1`), `limit` (optional int `1..100`, mặc định `20`).
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "title": "Environment & Climate",
        "description": "Từ vựng IELTS Reading chủ đề môi trường",
        "coverImage": null,
        "folderId": "11111111-1111-4111-8111-111111111111",
        "folder": {
          "id": "11111111-1111-4111-8111-111111111111",
          "name": "IELTS Reading",
          "icon": "book-open",
          "color": "#2563EB"
        },
        "roadmapId": null,
        "sortOrder": 0,
        "isSystem": false,
        "wordCount": 40,
        "masteredCount": 16,
        "learningCount": 10,
        "unlearnedCount": 14,
        "progressPct": 40,
        "createdAt": "2026-12-08T10:05:00.000Z",
        "updatedAt": "2026-12-08T10:05:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
  ```
- **Lưu ý:** Chỉ trả về bộ từ cá nhân (`is_system = false AND user_id = currentUser.id`). `progressPct = wordCount > 0 ? Math.round((masteredCount / wordCount) * 100) : 0`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

##### 6. `POST /api/v1/decks`
- **Request Body:**
  ```json
  {
    "title": "Environment & Climate",
    "description": "Từ vựng IELTS Reading chủ đề môi trường",
    "folderId": "11111111-1111-4111-8111-111111111111",
    "coverImage": null,
    "sortOrder": 0
  }
  ```
- **Validate:** `title` bắt buộc (`1..150` sau trim); `description` optional (`≤ 1000`); `folderId` optional UUID hoặc `null` (nếu có phải thuộc `currentUser.id`); `coverImage` optional URL hợp lệ (`http://`, `https://` hoặc `/uploads/...`, `≤ 500`); `sortOrder` optional int `≥ 0`.
- **Response `201`:** `{ success: true, data: DeckSummary }`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (nếu `folderId` không tồn tại hoặc thuộc user khác).

##### 7. `GET /api/v1/decks/:deckId`
- **Phân quyền:** Cho phép khi `deck.isSystem === true` (mở khóa 100%) HOẶC `deck.userId === currentUser.id`. Trái lại trả `404 NOT_FOUND`.
- **Query Params:**
  - `page` (mặc định `1`), `limit` (mặc định `20`, tối đa `100`)
  - `search` (optional string, trim tối đa `150` ký tự)
  - `status` (`ALL` | `MASTERED` | `UNLEARNED`, mặc định `ALL`)
  - `sort` (`sortOrder_asc` | `createdAt_desc` | `createdAt_asc` | `term_asc` | `term_desc`, mặc định `sortOrder_asc`)
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "deck": {
        "id": "22222222-2222-4222-8222-222222222222",
        "title": "Environment & Climate",
        "description": "Từ vựng IELTS Reading chủ đề môi trường",
        "coverImage": null,
        "folderId": "11111111-1111-4111-8111-111111111111",
        "folder": { "id": "...", "name": "IELTS Reading", "icon": "book-open", "color": "#2563EB" },
        "roadmapId": null,
        "roadmap": null,
        "sortOrder": 0,
        "isSystem": false,
        "createdAt": "2026-12-08T10:05:00.000Z",
        "updatedAt": "2026-12-08T10:05:00.000Z"
      },
      "stats": {
        "totalWords": 40,
        "masteredWords": 16,
        "learningWords": 10,
        "unlearnedWords": 14,
        "progressPct": 40
      },
      "words": [
        {
          "id": "33333333-3333-4333-8333-333333333333",
          "deckId": "22222222-2222-4222-8222-222222222222",
          "term": "resilient",
          "ipa": "/rɪˈzɪl.jənt/",
          "partOfSpeech": "adj",
          "meaning": "kiên cường, bền bỉ",
          "exampleEn": "Coastal ecosystems must become more resilient to storms.",
          "exampleVi": "Hệ sinh thái ven biển cần trở nên bền bỉ hơn trước bão.",
          "audioUrl": "/uploads/tts/e3b0c442....mp3",
          "imageUrl": null,
          "note": "Thường đi với giới từ to",
          "sortOrder": 0,
          "createdAt": "2026-12-08T10:10:00.000Z",
          "updatedAt": "2026-12-08T10:10:00.000Z",
          "progress": {
            "srsLevel": 2,
            "masteryStatus": "LEARNING",
            "isManualMastered": false,
            "nextReviewAt": "2026-12-11T10:00:00.000Z"
          }
        }
      ]
    },
    "meta": { "page": 1, "limit": 20, "total": 40, "totalPages": 2 }
  }
  ```
- **Lưu ý quy tắc thống kê & lọc:**
  - `stats` luôn phản ánh toàn bộ bộ từ (không bị thu hẹp theo `search`/`status`).
  - `meta.total` phản ánh tổng số từ khớp điều kiện `search` + `status`.
  - Khi từ chưa có dòng trong `user_word_progress`, trả về mặc định `progress: { srsLevel: 0, masteryStatus: "UNLEARNED", isManualMastered: false, nextReviewAt: null }`.
  - Quy tắc lọc: `status=MASTERED` → `p.mastery_status = 'MASTERED'`; `status=UNLEARNED` → `p.mastery_status IS NULL OR p.mastery_status IN ('UNLEARNED', 'LEARNING')`; `status=ALL` → tất cả.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

##### 8. `PATCH /api/v1/decks/:deckId`
- **Request Body:** (tất cả optional) `{ "title"?: string, "description"?: string | null, "folderId"?: string | null, "coverImage"?: string | null, "sortOrder"?: number }`.
- **Phân quyền:** Nếu không tồn tại hoặc thuộc user khác → `404 NOT_FOUND`; nếu `isSystem === true` → `403 FORBIDDEN`.
- **Response `200`:** `{ success: true, data: DeckSummary }`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

##### 9. `DELETE /api/v1/decks/:deckId`
- **Phân quyền:** `isSystem === true` → `403 FORBIDDEN`; không tồn tại / của user khác → `404 NOT_FOUND`.
- **Hành vi:** Xóa bộ từ trong transaction (`ON DELETE CASCADE` xóa `words` và `user_word_progress` liên quan).
- **Response `200`:** `{ success: true, data: { deleted: true, id: "<deckId>" } }`.
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

---

#### Nhóm C — Quản lý Từ vựng & Kho từ tổng (`/api/v1/decks/:deckId/words*`, `/api/v1/words*`)

##### 10. `POST /api/v1/decks/:deckId/words`
- **Request Body:**
  ```json
  {
    "term": "resilient",
    "meaning": "kiên cường, bền bỉ",
    "ipa": "/rɪˈzɪl.jənt/",
    "partOfSpeech": "adj",
    "exampleEn": "Coastal ecosystems must become more resilient to storms.",
    "exampleVi": "Hệ sinh thái ven biển cần trở nên bền bỉ hơn trước bão.",
    "imageUrl": null,
    "note": "Thường đi với giới từ to",
    "allowDuplicate": false
  }
  ```
- **Validate:**
  - `term` bắt buộc (`1..150` sau trim), `meaning` bắt buộc (`1..500` sau trim).
  - `ipa` (`≤ 120`), `partOfSpeech` (`≤ 50`), `exampleEn` (`≤ 1000`), `exampleVi` (`≤ 1000`), `note` (`≤ 2000`).
  - `audioUrl`, `imageUrl` (`≤ 500`, chỉ chấp nhận URL `http://`, `https://` hoặc đường dẫn nội bộ `/uploads/...`).
  - `allowDuplicate` boolean optional (mặc định `false`).
- **Kiểm tra trùng:** Nếu `allowDuplicate === false`, tìm từ có `LOWER(TRIM(term)) === normalizedTerm` trong cùng `deckId`. Nếu tồn tại → trả `409 CONFLICT`:
  ```json
  {
    "success": false,
    "error": {
      "code": "CONFLICT",
      "message": "Từ này đã tồn tại trong bộ từ",
      "details": {
        "existingWord": {
          "id": "33333333-3333-4333-8333-333333333333",
          "term": "resilient",
          "meaning": "kiên cường, bền bỉ",
          "partOfSpeech": "adj"
        }
      }
    }
  }
  ```
- **Response `201`:** `{ success: true, data: WordItem }`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (deck hệ thống), `404 NOT_FOUND`, `409 CONFLICT`.

##### 11. `POST /api/v1/decks/:deckId/words/bulk`
- **Request Body:**
  ```json
  {
    "duplicateStrategy": "skip",
    "words": [
      {
        "term": "ubiquitous",
        "meaning": "phổ biến khắp nơi",
        "ipa": "/juːˈbɪk.wɪ.təs/",
        "partOfSpeech": "adj",
        "exampleEn": "Smartphones have become ubiquitous.",
        "exampleVi": "Điện thoại thông minh đã trở nên phổ biến khắp nơi.",
        "note": null
      }
    ]
  }
  ```
- **Validate:**
  - `duplicateStrategy`: optional enum `'skip' | 'overwrite' | 'allow'` (mặc định `'skip'`).
  - `words`: mảng bắt buộc, `ArrayMinSize(1)`, `ArrayMaxSize(500)`. Mỗi phần tử áp dụng cùng ràng buộc trường như thêm từ đơn lẻ.
- **Response `201`:**
  ```json
  {
    "success": true,
    "data": {
      "insertedCount": 18,
      "updatedCount": 0,
      "skippedCount": 2,
      "words": [ /* danh sách WordItem vừa được chèn/cập nhật */ ],
      "errors": []
    }
  }
  ```
- **Mã lỗi:** `400 VALIDATION_ERROR` (mảng rỗng, `> 500` từ, hoặc sai trường), `401 UNAUTHORIZED`, `403 FORBIDDEN` (deck hệ thống), `404 NOT_FOUND`.

##### 12. `DELETE /api/v1/decks/:deckId/words/bulk`
- **Request Body:**
  ```json
  {
    "wordIds": [
      "33333333-3333-4333-8333-333333333333",
      "44444444-4444-4444-8444-444444444444"
    ]
  }
  ```
- **Validate:** `wordIds` mảng UUID v4 không rỗng (`1..500`).
- **Hành vi:** Kiểm tra quyền sở hữu `deckId` (`isSystem === false && userId === currentUser.id`), sau đó `deleteMany({ where: { deckId, id: { in: wordIds } } })` — chỉ xóa các từ thuộc đúng `deckId`.
- **Response `200`:** `{ success: true, data: { deletedCount: 2 } }`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

##### 13. `GET /api/v1/words`
- **Query Params:**
  - `search` (optional string)
  - `folderId` (optional UUID)
  - `deckId` (optional UUID)
  - `status` (`ALL` | `MASTERED` | `UNLEARNED`, mặc định `ALL`)
  - `includeSystem` (optional boolean, mặc định `false`): khi `true`, bao gồm thêm các từ trong bộ từ hệ thống (`is_system = true`) mà người dùng hiện tại đã có bản ghi tiến độ trong `user_word_progress`.
  - `sort` (`createdAt_desc` | `createdAt_asc` | `term_asc` | `term_desc`, mặc định `createdAt_desc`)
  - `page` (mặc định `1`), `limit` (mặc định `20`, tối đa `100`)
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "33333333-3333-4333-8333-333333333333",
        "deckId": "22222222-2222-4222-8222-222222222222",
        "deckTitle": "Environment & Climate",
        "deckIsSystem": false,
        "folderId": "11111111-1111-4111-8111-111111111111",
        "folderName": "IELTS Reading",
        "term": "resilient",
        "ipa": "/rɪˈzɪl.jənt/",
        "partOfSpeech": "adj",
        "meaning": "kiên cường, bền bỉ",
        "exampleEn": "Coastal ecosystems must become more resilient to storms.",
        "exampleVi": "Hệ sinh thái ven biển cần trở nên bền bỉ hơn trước bão.",
        "audioUrl": "/uploads/tts/e3b0c442....mp3",
        "imageUrl": null,
        "note": "Thường đi với giới từ to",
        "sortOrder": 0,
        "createdAt": "2026-12-08T10:10:00.000Z",
        "updatedAt": "2026-12-08T10:10:00.000Z",
        "progress": {
          "srsLevel": 2,
          "masteryStatus": "LEARNING",
          "isManualMastered": false,
          "nextReviewAt": "2026-12-11T10:00:00.000Z"
        }
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 120, "totalPages": 6 }
  }
  ```
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

##### 14. `PATCH /api/v1/words/:wordId`
- **Request Body:** (tất cả optional) `{ term?, meaning?, ipa?, partOfSpeech?, exampleEn?, exampleVi?, imageUrl?, audioUrl?, note?, sortOrder? }`.
- **Phân quyền:** `deck.isSystem === true` → `403 FORBIDDEN`; không tồn tại hoặc `deck.userId !== currentUser.id` → `404 NOT_FOUND`.
- **Hành vi đặc biệt:**
  - Giữ nguyên bản ghi `user_word_progress` của từ.
  - Nếu `term` thay đổi (sau trim) và người dùng không truyền `audioUrl` mới, trong khi `audioUrl` cũ bắt đầu bằng `/uploads/tts/`, hệ thống tự đặt `audioUrl = null` để lần phát âm tiếp theo sinh đúng audio cho từ mới.
- **Response `200`:** `{ success: true, data: WordItem }`.
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

##### 15. `DELETE /api/v1/words/:wordId`
- **Phân quyền:** `deck.isSystem === true` → `403 FORBIDDEN`; không tồn tại hoặc thuộc user khác → `404 NOT_FOUND`.
- **Hành vi:** Xóa từ khỏi bảng `words` (`ON DELETE CASCADE` xóa `user_word_progress` liên quan).
- **Response `200`:** `{ success: true, data: { deleted: true, id: "<wordId>", deckId: "<deckId>" } }`.
- **Mã lỗi:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

##### 16. `PATCH /api/v1/words/:wordId/mastery`
- **Phân quyền:** Cho phép với mọi từ thuộc bộ từ cá nhân của `currentUser` HOẶC bất kỳ bộ từ hệ thống nào (`deck.isSystem === true`). Từ thuộc tài khoản khác → `404 NOT_FOUND`.
- **Request Body:** `{ "mastered": true }` (boolean bắt buộc).
- **Hành vi:**
  - `mastered === true`: upsert `user_word_progress(userId, wordId)` với `masteryStatus = 'MASTERED'`, `isManualMastered = true`, `srsLevel = 5`, `lastReviewedAt = NOW()`, `nextReviewAt = NOW() + 30 ngày`.
  - `mastered === false`: upsert `user_word_progress(userId, wordId)` với `masteryStatus = 'UNLEARNED'`, `isManualMastered = false`, `srsLevel = 0`, `nextReviewAt = NOW()`.
  - Tính lại `deckStats` của bộ từ chứa từ này để UI cập nhật `%` ngay lập tức.
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "wordId": "33333333-3333-4333-8333-333333333333",
      "deckId": "22222222-2222-4222-8222-222222222222",
      "progress": {
        "srsLevel": 5,
        "masteryStatus": "MASTERED",
        "isManualMastered": true,
        "nextReviewAt": "2027-01-07T10:15:00.000Z"
      },
      "deckStats": {
        "totalWords": 40,
        "masteredWords": 17,
        "learningWords": 9,
        "unlearnedWords": 14,
        "progressPct": 43
      }
    }
  }
  ```
- **Mã lỗi:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

#### Nhóm D — Phát âm Edge Neural TTS (`/api/v1/tts`)

##### 17. `POST /api/v1/tts/synthesize`
- **Request Body:**
  ```json
  {
    "text": "resilient",
    "voice": "Aria",
    "speed": 1.0,
    "wordId": "33333333-3333-4333-8333-333333333333"
  }
  ```
- **Validate:**
  - `text`: string bắt buộc, sau trim + gộp khoảng trắng có độ dài `1..300` ký tự.
  - `voice`: optional enum `'Aria' | 'Andrew' | 'Sonia' | 'Ryan'` (mặc định `'Aria'`).
  - `speed`: optional number trong `[0.75, 2.0]` (mặc định `1.0`).
  - `wordId`: optional UUID v4.
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "audioUrl": "/uploads/tts/9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08.mp3",
      "cached": false,
      "voice": "Aria",
      "speed": 1.0
    }
  }
  ```
- **Mã lỗi:**
  - `400 VALIDATION_ERROR` — `text` rỗng / `> 300` ký tự, `voice` sai, `speed` ngoài `[0.75, 2.0]`.
  - `401 UNAUTHORIZED`.
  - `503 SERVICE_UNAVAILABLE` — dịch vụ Edge TTS lỗi mạng / hết thời gian chờ (tự kích hoạt fallback Web Speech API ở Frontend).

---

## 4. Luồng xử lý chính

### 4.1. Luồng tìm kiếm Full-Text kết hợp Fallback & Lọc trạng thái (`VOCAB-04`, `VOCAB-09`)

1. Chuẩn hóa từ khóa: `normalized = search.trim().replace(/\s+/g, ' ')`.
2. Tách và làm sạch toán tử MySQL Boolean Mode (`+ - @ < > ~ * " ( )`) thành danh sách token hợp lệ:
   - Nếu `tokens.length > 0` và **mọi token đều có độ dài ký tự UTF-8 `≥ 3`** (`[...token].length >= 3`):
     - Tạo biểu thức Boolean Mode: `booleanExpr = tokens.map(t => '+' + t + '*').join(' ')`.
     - Chạy truy vấn có tham số hóa `Prisma.sql` sử dụng `MATCH(w.term, w.meaning) AGAINST (${booleanExpr} IN BOOLEAN MODE)` kết hợp `LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ${userId}` và điều kiện `status`.
     - Nếu kết quả trả về `total === 0` (ví dụ tìm chuỗi con ở giữa từ hoặc từ rơi vào stopword của MySQL), tự động chạy nhánh fallback `LIKE`.
   - Nếu **có bất kỳ token nào dài `< 3` ký tự** (ví dụ `"bền bỉ"`, `"go"`, `"in"`, `"ăn"`):
     - Chuyển thẳng sang truy vấn `LIKE` có tham số hóa: `(w.term LIKE ${'%' + normalized + '%'} OR w.meaning LIKE ${'%' + normalized + '%'})` (nếu có nhiều từ, kiểm tra khớp hoặc theo cụm đầy đủ).
3. Phân trang (`LIMIT ? OFFSET ?`) và sắp xếp theo allowlist tĩnh (`sortOrder_asc`, `createdAt_desc`, `createdAt_asc`, `term_asc`, `term_desc`) — tuyệt đối không nội suy chuỗi thô từ client vào `ORDER BY`.

### 4.2. Luồng Nhập từ hàng loạt (Bulk Add) qua Paste / CSV / JSON (`VOCAB-06`)

```mermaid
sequenceDiagram
    participant U as Người học (Web)
    participant P as bulk-parser.ts (Client)
    participant API as VocabularyModule (NestJS)
    participant DB as MySQL 8.0

    U->>P: Chọn tab Paste / Upload CSV / JSON (<= 5 MB)
    P->>P: Parse dòng, kiểm tra Zod (term, meaning, URL...), đánh dấu dòng lỗi
    P-->>U: Hiển thị Bảng Xem trước (chỉnh sửa / bỏ chọn / chọn duplicateStrategy)
    U->>P: Bấm "Lưu hàng loạt" (N từ hợp lệ)
    loop Chia từng batch tối đa 500 từ (nếu N > 500)
        P->>API: POST /api/v1/decks/:deckId/words/bulk { words[<=500], duplicateStrategy }
        API->>DB: Kiểm tra deck tồn tại, userId khớp & isSystem = false
        API->>DB: Transaction: tải map term hiện có, tính max(sortOrder), chèn/cập nhật/bỏ qua
        DB-->>API: Commit thành công
        API-->>P: 201 { insertedCount, updatedCount, skippedCount, words, errors }
    end
    P-->>U: Tổng hợp số từ đã thêm/cập nhật/bỏ qua + invalidate React Query cache
```

### 4.3. Luồng Phát âm TTS với Cache cục bộ & Fallback Web Speech API (`VOCAB-10`, `VOCAB-11`)

```mermaid
sequenceDiagram
    participant U as Người học
    participant Player as useTtsPlayback / tts-player.ts
    participant API as TtsController & TtsService
    participant Disk as website/uploads/tts/
    participant Edge as msedge-tts (Adapter)
    participant WebSpeech as window.speechSynthesis

    U->>Player: Bấm nút loa (term hoặc exampleEn)
    Player->>Player: Dừng âm thanh/giọng đọc trước đó ngay lập tức
    alt Từ có audioUrl tùy chỉnh (không phải TTS hoặc đã khớp cache)
        Player->>Player: Phát trực tiếp audioUrl (playbackRate = speed)
    else Cần sinh / lấy cache TTS theo (text, voice, speed)
        Player->>API: POST /api/v1/tts/synthesize { text, voice, speed, wordId? }
        API->>API: hash = SHA-256(normalizedText + "|" + voice + "|" + speed.toFixed(2))
        API->>Disk: Kiểm tra tồn tại <hash>.mp3 (size > 0)
        alt Cache HIT
            API-->>Player: 200 { audioUrl: "/uploads/tts/<hash>.mp3", cached: true }
        else Cache MISS
            API->>Edge: Single-flight: gọi msedge-tts (timeout 8s) hoặc MockTtsProvider
            alt Edge TTS thành công
                API->>Disk: Ghi file tạm <hash>.<pid>.tmp -> rename sang <hash>.mp3
                API-->>Player: 200 { audioUrl: "/uploads/tts/<hash>.mp3", cached: false }
            else Edge TTS lỗi / ngoại tuyến
                API-->>Player: 503 SERVICE_UNAVAILABLE
            end
        end
        alt Nhận được audioUrl và audio.play() thành công
            Player-->>U: Phát MP3 + hiện trạng thái đang phát trên dòng hiện tại
        else API lỗi (502/503/network) hoặc audio.play() thất bại
            Player->>WebSpeech: Fallback SpeechSynthesisUtterance(text, lang, rate=speed)
            alt Trình duyệt hỗ trợ speechSynthesis
                WebSpeech-->>U: Phát giọng trình duyệt mượt mà (không báo lỗi chặn)
            else Không hỗ trợ speechSynthesis
                Player-->>U: Hiện toast nhẹ "Không thể phát âm lúc này, vui lòng kiểm tra kết nối mạng"
            end
        end
    end
```

### 4.4. Luồng Đánh dấu thuộc thủ công (`VOCAB-08`)

1. Người dùng bấm nút gạt/chip **"Đã thuộc"** trên dòng từ tại `/decks/[deckId]` hoặc `/words`.
2. Frontend áp dụng **Optimistic UI** (cập nhật ngay trạng thái badge trên dòng từ để phản hồi tức thì) và gửi `PATCH /api/v1/words/:wordId/mastery { mastered: !current }`.
3. Backend xác minh quyền đọc từ (`deck.isSystem === true || deck.userId === currentUser.id`), upsert `user_word_progress`, tính lại `deckStats` và trả `200`.
4. Frontend đồng bộ kết quả thật vào cache React Query (`deck-detail`, `decks`, `words`); nếu lỗi mạng sẽ tự rollback UI về trạng thái trước đó và hiện toast lỗi.

---

## 5. Danh sách file sẽ tạo / sửa

*(Đường dẫn tương đối tính từ thư mục gốc `website/`.)*

### 5.1. Gói dùng chung (`packages/shared`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `packages/shared/src/modules/vocabulary.types.ts` | Sửa (thay placeholder SETUP) | Toàn bộ types, constants, DTO contracts cho Folder, Deck, Word, Bulk Add, Mastery, TTS (`PART_OF_SPEECH_SUGGESTIONS`, `MAX_BULK_WORDS_PER_REQUEST = 500`, `MAX_TTS_TEXT_LENGTH = 300`, `FolderItem`, `DeckSummary`, `DeckDetail`, `DeckStats`, `WordItem`, `WordWithDeckItem`, `BulkCreateWordsRequest/Result`, `SynthesizeTtsRequest/Response`...) |

### 5.2. Backend (`apps/api`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `apps/api/src/modules/vocabulary/vocabulary.module.ts` | Sửa (từ shell SETUP) | Đăng ký controllers, services và `TTS_PROVIDER` (tự chọn `MsEdgeTtsProvider` hoặc `MockTtsProvider` theo biến môi trường `TTS_MOCK`) |
| `apps/api/src/modules/vocabulary/vocabulary.constants.ts` | Tạo mới | Hằng số giới hạn độ dài, `MAX_BULK_WORDS = 500`, `MAX_TTS_TEXT_LENGTH = 300`, `TTS_VOICE_EDGE_MAP`, `MANUAL_MASTERED_REVIEW_DAYS = 30`, allowlist URL & sort |
| `apps/api/src/modules/vocabulary/controllers/folders.controller.ts` | Tạo mới | Routes `GET/POST /folders`, `PATCH/DELETE /folders/:folderId` |
| `apps/api/src/modules/vocabulary/controllers/decks.controller.ts` | Tạo mới | Routes `GET/POST /decks`, `GET/PATCH/DELETE /decks/:deckId`, `POST /decks/:deckId/words`, `POST/DELETE /decks/:deckId/words/bulk` |
| `apps/api/src/modules/vocabulary/controllers/words.controller.ts` | Tạo mới | Routes `GET /words`, `PATCH/DELETE /words/:wordId`, `PATCH /words/:wordId/mastery` |
| `apps/api/src/modules/vocabulary/controllers/tts.controller.ts` | Tạo mới | Route `POST /tts/synthesize` (`@HttpCode(200)`) |
| `apps/api/src/modules/vocabulary/services/folders.service.ts` | Tạo mới | Nghiệp vụ CRUD thư mục, đếm `deckCount`, xóa an toàn (`SET NULL` trong transaction) |
| `apps/api/src/modules/vocabulary/services/decks.service.ts` | Tạo mới | Nghiệp vụ CRUD bộ từ cá nhân, tổng hợp thống kê tiến độ chống N+1, truy vấn chi tiết bộ từ (cá nhân + hệ thống mở 100%) |
| `apps/api/src/modules/vocabulary/services/words.service.ts` | Tạo mới | Thêm đơn lẻ (chống trùng `409`), Bulk Add (`skip`/`overwrite`/`allow`, transaction), Bulk Delete, Sửa/Xóa từ, Đánh dấu thuộc thủ công (`mastery`), Kho từ tổng `/words`, tìm kiếm Full-Text + fallback `LIKE` |
| `apps/api/src/modules/vocabulary/services/tts.service.ts` | Tạo mới | Chuẩn hóa văn bản, tính SHA-256 cache key, kiểm tra cache cục bộ, single-flight concurrency lock, ghi file nguyên tử vào `website/uploads/tts/`, cập nhật `words.audio_url` tùy chọn |
| `apps/api/src/modules/vocabulary/providers/tts-provider.interface.ts` | Tạo mới | Interface `TtsProvider` + injection token `TTS_PROVIDER` |
| `apps/api/src/modules/vocabulary/providers/msedge-tts.provider.ts` | Tạo mới | Adapter gọi `msedge-tts` với 4 giọng Neural và prosody rate (`timeout 8s`) |
| `apps/api/src/modules/vocabulary/providers/mock-tts.provider.ts` | Tạo mới | Adapter sinh buffer MP3 giả hợp lệ cho môi trường offline / Jest test (`TTS_MOCK=true`) |
| `apps/api/src/modules/vocabulary/utils/fulltext-search.util.ts` | Tạo mới | Hàm thuần chuẩn hóa từ khóa, thoát toán tử Boolean Mode MySQL, quyết định dùng `FULLTEXT` hay `LIKE` fallback |
| `apps/api/src/modules/vocabulary/dto/folder.dto.ts` | Tạo mới | `CreateFolderDto`, `UpdateFolderDto` |
| `apps/api/src/modules/vocabulary/dto/deck.dto.ts` | Tạo mới | `CreateDeckDto`, `UpdateDeckDto`, `GetDecksQueryDto`, `GetDeckDetailQueryDto` |
| `apps/api/src/modules/vocabulary/dto/word.dto.ts` | Tạo mới | `CreateWordDto`, `UpdateWordDto`, `BulkCreateWordsDto`, `BulkDeleteWordsDto`, `GetWordsQueryDto`, `UpdateWordMasteryDto` (kèm custom validator URL an toàn) |
| `apps/api/src/modules/vocabulary/dto/tts.dto.ts` | Tạo mới | `SynthesizeTtsDto` |
| `apps/api/src/modules/vocabulary/__tests__/folders.service.spec.ts` | Tạo mới | Unit test CRUD thư mục, xóa an toàn chuyển `folderId = null` |
| `apps/api/src/modules/vocabulary/__tests__/decks-words.service.spec.ts` | Tạo mới | Unit test CRUD deck/word, bảo vệ bộ từ hệ thống `403`, Bulk Add (`skip/overwrite/allow`), `409` duplicate, `mastery`, `fulltext-search.util` |
| `apps/api/src/modules/vocabulary/__tests__/tts.service.spec.ts` | Tạo mới | Unit test SHA-256 cache key, cache miss → tạo file → cache hit, chặn path traversal, lỗi upstream `503` |
| `apps/api/src/modules/vocabulary/__tests__/vocabulary.integration.spec.ts` | Tạo mới | Integration test (Supertest) kiểm tra trọn bộ 17 endpoint, phân quyền `401/403/404/409`, phân trang, Bulk Add, TTS mock |

### 5.3. Frontend (`apps/web`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `apps/web/src/features/vocabulary/vocabulary.api.ts` | Tạo mới | Các hàm gọi 17 API `/folders`, `/decks`, `/words`, `/tts/synthesize` qua `apiClient` |
| `apps/web/src/features/vocabulary/vocabulary.schemas.ts` | Tạo mới | Zod schemas validate form Folder, Deck, Word, Bulk Add item |
| `apps/web/src/features/vocabulary/vocabulary.hooks.ts` | Tạo mới | TanStack Query keys, queries và mutations (kèm Optimistic UI cho đánh dấu thuộc thủ công và invalidate cache đồng bộ) |
| `apps/web/src/features/vocabulary/bulk-parser.ts` | Tạo mới | Parser thuần chạy client cho Paste (`Tab`/`-`/`|`/` ,`), CSV (RFC 4180 + BOM), JSON, kiểm tra kích thước ≤ 5 MB, chia batch `500` từ |
| `apps/web/src/features/vocabulary/use-tts-playback.ts` | Tạo mới | Hook đọc `ttsVoice`/`ttsSpeed` từ `useAudioStore`, gọi `tts-player`, quản lý `playingKey` chống chồng âm, hiện toast khi cả API lẫn Web Speech không khả dụng |
| `apps/web/src/components/vocabulary/FolderSidebar.tsx` | Tạo mới | Cột danh sách thư mục ("Tất cả", "Chưa phân thư mục", danh sách thư mục cá nhân với icon/color/deckCount + nút tạo/sửa/xóa) |
| `apps/web/src/components/vocabulary/FolderFormModal.tsx` | Tạo mới | Modal tạo / chỉnh sửa thư mục (tên, chọn icon Lucide, chọn màu nhãn) |
| `apps/web/src/components/vocabulary/DeckCard.tsx` | Tạo mới | Thẻ bộ từ phong cách vở ghi chép: tiêu đề, mô tả, thẻ thư mục, thanh tiến độ `%`, nút "Luyện tập", menu Sửa/Di chuyển/Xóa |
| `apps/web/src/components/vocabulary/DeckFormModal.tsx` | Tạo mới | Modal tạo / chỉnh sửa / di chuyển thư mục cho bộ từ cá nhân |
| `apps/web/src/components/vocabulary/ConfirmDeleteDialog.tsx` | Tạo mới | Hộp thoại xác nhận xóa dùng chung cho Thư mục (nhắc rõ không xóa bộ từ bên trong), Bộ từ và Từ vựng |
| `apps/web/src/components/vocabulary/WordFormModal.tsx` | Tạo mới | Modal thêm / sửa từ đơn lẻ đầy đủ trường (`term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`, `imageUrl`, `note`) + xử lý thông minh khi gặp `409 Conflict` (chọn sửa từ cũ hoặc vẫn thêm mới với `allowDuplicate: true`) |
| `apps/web/src/components/vocabulary/BulkAddWordsModal.tsx` | Tạo mới | Modal nhập hàng loạt 3 tab (`Dán văn bản`, `CSV`, `JSON`), bảng xem trước lỗi/hợp lệ, chỉnh sửa/bỏ chọn dòng, chọn chiến lược trùng và thanh tiến độ lưu theo batch `500` từ |
| `apps/web/src/components/vocabulary/WordTable.tsx` | Tạo mới | Bảng từ vựng responsive (table desktop / card mobile): checkbox chọn nhiều, nút loa cho `term` và `exampleEn`, badge `Đã thuộc` / `Chưa thuộc` + cấp `Lv0..Lv5`, hành động sửa/xóa (tự ẩn khi `isSystem = true`), cột `deckTitle` tùy chọn cho `/words` |
| `apps/web/src/components/vocabulary/TtsAudioButton.tsx` | Tạo mới | Nút loa tái sử dụng hiển thị trạng thái đang tải / đang phát, hỗ trợ phát từ hoặc câu ví dụ |
| `apps/web/src/components/vocabulary/PaginationBar.tsx` | Tạo mới | Thanh điều hướng phân trang hiển thị `Hiển thị X–Y / tổng Z` |
| `apps/web/src/components/vocabulary/WordsToolbarAiSlot.tsx` | Tạo mới | Component slot mở rộng trên thanh công cụ `/words` (mặc định dẫn tới `/ai`, cho phép module `AI_GEN` gắn thẳng nút mở Modal Tạo từ AI mà không phải sửa trang `/words`) |
| `apps/web/src/app/(dashboard)/decks/page.tsx` | Tạo mới | Trang Quản lý Thư mục & Bộ từ cá nhân |
| `apps/web/src/app/(dashboard)/decks/[deckId]/page.tsx` | Tạo mới | Trang Chi tiết bộ từ (cá nhân & hệ thống mở 100%), bảng từ, tìm kiếm Full-Text, lọc trạng thái, Bulk Add, nút "Luyện tập" |
| `apps/web/src/app/(dashboard)/words/page.tsx` | Tạo mới | Trang Kho từ vựng tổng hợp xuyên suốt bộ từ kèm `WordsToolbarAiSlot` |
| `apps/web/src/features/vocabulary/__tests__/bulk-parser.test.ts` | Tạo mới | Vitest unit test cho parser Paste, CSV (UTF-8, dấu phẩy trong ngoặc kép), JSON, kiểm tra dòng lỗi & chia batch 500 |
| `apps/web/src/features/vocabulary/__tests__/use-tts-playback.test.ts` | Tạo mới | Vitest unit test luồng ưu tiên Backend TTS, dừng âm thanh cũ khi bấm từ mới, fallback Web Speech API khi lỗi `503`, toast khi không có `speechSynthesis` |
| `apps/web/src/components/vocabulary/__tests__/decks-and-words.test.tsx` | Tạo mới | RTL component test cho `/decks`, `/decks/[deckId]` (phân biệt bộ từ cá nhân vs bộ từ hệ thống), tìm kiếm/lọc, đánh dấu thuộc thủ công và Bulk Add preview |

---

## 6. Thay đổi file chung (tối thiểu hóa xung đột)

Thiết kế tuân thủ chặt kiến trúc tách biệt module của `SETUP` để các developer làm song song **không xung đột**:

| File chung (thuộc `SETUP`) | Mức độ thay đổi | Chi tiết chính xác |
| :--- | :--- | :--- |
| `apps/api/prisma/schema.prisma` & `database/schema.sql` | **Không sửa** | Tất cả 4 bảng (`folders`, `decks`, `words`, `user_word_progress`), khóa ngoại `ON DELETE SET NULL` / `CASCADE` và `FULLTEXT INDEX ft_words_term_meaning` đã được `SETUP` tạo sẵn 100%. |
| `apps/api/src/app.module.ts` | **Không sửa** | `SETUP` đã import sẵn `VocabularyModule`. |
| `apps/api/src/main.ts` | **Không sửa** | `SETUP` đã cấu hình sẵn `/api/v1`, `ValidationPipe` và static serving `/uploads/*` từ `website/uploads/`. |
| `apps/api/package.json` & `apps/web/package.json` | **Không sửa** | `SETUP` đã cài sẵn `msedge-tts`, `@tanstack/react-query`, `zod`, `react-hook-form`, `lucide-react`, `sonner`. |
| `packages/shared/src/index.ts` | **Không sửa** | `SETUP` đã re-export sẵn `./modules/vocabulary.types`. |
| `apps/web/src/components/layout/nav-items.ts` | **Không sửa** | `SETUP` đã khai báo sẵn 2 mục menu `/decks` và `/words`. |
| `apps/web/src/lib/tts-player.ts` | **Sửa tối thiểu (cập nhật endpoint & stop/listener)** | Đảm bảo `tts-player.ts` gọi đúng endpoint chuẩn `POST /api/v1/tts/synthesize` với `{ text, voice, speed, wordId }` qua `apiClient` (thay vì URL placeholder ở giai đoạn `SETUP`), hỗ trợ `stopCurrentAudio()`, fallback tự động sang `window.speechSynthesis` khi nhận lỗi `502`/`503`/mạng, và trả về kết quả `{ played: boolean, source: 'audio' | 'speech' | 'none' }` để UI hiển thị toast nhẹ nếu không phát được. Giữ nguyên chữ ký hàm public tương thích với `AUTH` (`/settings` nút Nghe thử) và `SETUP` tests. |
| `apps/api/.env.example` | **Bổ sung tối thiểu (1 dòng nếu chưa có)** | Thêm tùy chọn `TTS_MOCK=false` (dùng khi chạy kiểm thử offline không cần mạng tới Microsoft Edge) nếu `SETUP` chưa khai báo. |

---

## 7. Phân rã Task BACKEND và Task FRONTEND

### 7.1. Task SHARED (thực hiện đầu tiên)
- **Task S-1 — Hợp đồng kiểu dữ liệu `@vocab/shared` (`vocabulary.types.ts`):**
  - Import `MasteryStatus`, `TtsVoice`, `PaginationMeta` từ `./common.types`.
  - Khai báo đầy đủ interface/type/constant cho Folder, Deck, Word, Bulk Add, Mastery, TTS.
  - Xác nhận `pnpm --filter @vocab/shared build` biên dịch sạch, không trùng tên export với các file `*.types.ts` khác.

### 7.2. Task BACKEND (`apps/api/src/modules/vocabulary/`)
- **Task BE-1 — Hạ tầng Constants, DTOs & Full-Text Search Utility:**
  - Cài đặt `vocabulary.constants.ts`, các file DTO trong `dto/` (`folder.dto.ts`, `deck.dto.ts`, `word.dto.ts`, `tts.dto.ts`) với validation chặt chẽ (trim, độ dài khớp MySQL, URL allowlist `http://`/`https://`/`/uploads/...`, `speed` trong `[0.75, 2.0]`, mảng bulk `1..500`).
  - Cài đặt `utils/fulltext-search.util.ts` xử lý an toàn toán tử `BOOLEAN MODE` và tự động quyết định `FULLTEXT` vs `LIKE` fallback cho token `< 3` ký tự (như `"bền bỉ"`, `"go"`).
- **Task BE-2 — Quản lý Thư mục & Bộ từ (VOCAB-01, VOCAB-02, VOCAB-03):**
  - Cài đặt `folders.service.ts` + `folders.controller.ts` (CRUD, đếm `deckCount`, xóa thư mục trong transaction chuyển `folder_id = null`).
  - Cài đặt `decks.service.ts` + `decks.controller.ts` (`GET/POST /decks`, `GET/PATCH/DELETE /decks/:deckId`), tính toán `wordCount`/`masteredCount`/`progressPct` không gây N+1, mở 100% quyền đọc cho bộ từ hệ thống (`isSystem = true`) và chặn `403` khi sửa/xóa bộ từ hệ thống.
- **Task BE-3 — Quản lý Từ vựng, Bulk Add, Đánh dấu thuộc & Kho từ tổng (VOCAB-04..VOCAB-09):**
  - Cài đặt `words.service.ts` + `words.controller.ts` và các endpoint word trên `decks.controller.ts`:
    - `POST /decks/:deckId/words` (chống trùng không phân biệt hoa/thường `409 Conflict` kèm `existingWord`, hỗ trợ `allowDuplicate: true`).
    - `POST /decks/:deckId/words/bulk` (tối đa `500` từ/request trong transaction, hỗ trợ `skip` / `overwrite` / `allow`).
    - `DELETE /decks/:deckId/words/bulk` (chỉ xóa từ thuộc đúng `deckId` và đúng chủ sở hữu).
    - `GET /words` (lọc `search`, `folderId`, `deckId`, `status`, `includeSystem`, phân trang).
    - `PATCH /words/:wordId` (giữ nguyên tiến độ SRS, làm mới `audioUrl` cache cũ khi đổi `term`) & `DELETE /words/:wordId`.
    - `PATCH /words/:wordId/mastery` (upsert `user_word_progress` cho cả từ cá nhân và từ hệ thống, đồng bộ `srsLevel = 5 / +30 ngày` hoặc `0 / NOW()`, trả kèm `deckStats`).
- **Task BE-4 — Dịch vụ Phát âm Edge Neural TTS + Cache cục bộ (VOCAB-10):**
  - Cài đặt `tts-provider.interface.ts`, `msedge-tts.provider.ts`, `mock-tts.provider.ts`, `tts.service.ts`, `tts.controller.ts` và nối vào `vocabulary.module.ts`.
  - Đảm bảo khóa cache SHA-256 hex (chống path traversal), single-flight lock chống ghi đồng thời, ghi file nguyên tử `.tmp → .mp3` trong `website/uploads/tts/`, timeout `8s` trả `503 SERVICE_UNAVAILABLE` khi lỗi mạng.
- **Task BE-5 — Unit Test & Integration Test Backend:**
  - Viết và chạy pass `folders.service.spec.ts`, `decks-words.service.spec.ts`, `tts.service.spec.ts`, `vocabulary.integration.spec.ts` (Jest + Supertest, chạy hoàn toàn offline với `MockTtsProvider`).

### 7.3. Task FRONTEND (`apps/web/src/`)
- **Task FE-1 — Feature Layer, Bulk Parser & TTS Playback Hook (VOCAB-06, VOCAB-10, VOCAB-11):**
  - Cài đặt `vocabulary.api.ts`, `vocabulary.schemas.ts`, `vocabulary.hooks.ts`, `bulk-parser.ts` (Paste/CSV/JSON, giới hạn file 5 MB, chia batch 500 từ), `use-tts-playback.ts`.
  - Cập nhật tối thiểu `apps/web/src/lib/tts-player.ts` trỏ đúng `POST /api/v1/tts/synthesize`, dừng âm thanh trước đó ngay lập tức và fallback mượt sang `window.speechSynthesis`.
- **Task FE-2 — Trang Quản lý Thư mục & Bộ từ `/decks` (VOCAB-01, VOCAB-02):**
  - Xây dựng `FolderSidebar`, `FolderFormModal`, `DeckCard`, `DeckFormModal`, `ConfirmDeleteDialog` và ghép vào `apps/web/src/app/(dashboard)/decks/page.tsx` theo phong cách vở ghi chép (Light/Dark, responsive desktop & mobile).
- **Task FE-3 — Trang Chi tiết Bộ từ `/decks/[deckId]` & Modals quản lý từ (VOCAB-03..VOCAB-08):**
  - Xây dựng `WordTable`, `WordFormModal` (kèm luồng xử lý `409 Conflict` chọn sửa từ cũ / vẫn thêm mới), `BulkAddWordsModal` (3 tab + bảng preview + báo dòng lỗi + chọn chiến lược trùng + tiến độ theo batch), `TtsAudioButton`, `PaginationBar`.
  - Ghép vào `apps/web/src/app/(dashboard)/decks/[deckId]/page.tsx`: hiển thị đầy đủ 100% từ cho cả bộ từ cá nhân lẫn bộ từ hệ thống, tự ẩn nút thêm/sửa/xóa khi `deck.isSystem === true`, nút "Luyện tập" dẫn tới `/practice?deckId=<id>`, tìm kiếm debounce 300ms, lọc trạng thái, chọn nhiều để xóa hàng loạt và trạng thái rỗng thân thiện.
- **Task FE-4 — Trang Kho từ tổng hợp `/words` (VOCAB-09):**
  - Xây dựng `WordsToolbarAiSlot` (vùng slot sẵn cho `AI_GEN`) và trang `apps/web/src/app/(dashboard)/words/page.tsx` tích hợp tìm kiếm Full-Text, lọc thư mục/bộ từ/trạng thái, bật/tắt `includeSystem`, bấm link tới `/decks/[deckId]`, nghe TTS, đánh dấu thuộc và sửa/xóa nhanh tại chỗ.
- **Task FE-5 — Unit & Component Test Frontend:**
  - Viết và chạy pass `bulk-parser.test.ts`, `use-tts-playback.test.ts`, `decks-and-words.test.tsx` (Vitest + React Testing Library, chạy hoàn toàn offline).

---

## 8. Cách test

### 8.1. Lệnh kiểm thử tự động (Windows PowerShell, tại thư mục `website/`)

```powershell
# 1. Kiểm tra kiểu TypeScript và Lint toàn monorepo
pnpm typecheck
pnpm lint

# 2. Chạy kiểm thử Backend cho module VOCAB (Jest + Supertest, offline với MockTtsProvider)
$env:TTS_MOCK="true"
pnpm --filter @vocab/api test -- vocabulary

# 3. Chạy kiểm thử Frontend cho module VOCAB (Vitest + RTL, offline)
pnpm --filter @vocab/web test -- vocabulary

# 4. Kiểm tra không phá vỡ test nền tảng của SETUP (đặc biệt tts-player.test.ts)
pnpm --filter @vocab/web test -- tts-player

# 5. Kiểm tra Build toàn dự án
pnpm build
```

### 8.2. Ma trận kịch bản kiểm thử bắt buộc (đối chiếu AC VOCAB-01 → VOCAB-11)

| Nhóm kiểm thử | Ca kiểm thử trọng tâm | Kết quả kỳ vọng |
| :--- | :--- | :--- |
| **VOCAB-01 (Folders)** | Tạo nhiều thư mục không giới hạn; sửa tên/icon/color; xóa thư mục đang chứa deck; tên rỗng/`>100` ký tự hoặc ID user khác | `201` / `200`; xóa thư mục giữ nguyên deck với `folderId = null`; `400` / `404` |
| **VOCAB-02 (Decks CRUD)** | Liệt kê kèm `wordCount`/`masteredCount`/`progressPct`; tạo & di chuyển deck giữa thư mục; xóa deck cá nhân; thử `PATCH`/`DELETE` deck hệ thống hoặc của user khác | `200`/`201`; `403` cho deck hệ thống; `404` cho deck user khác |
| **VOCAB-03 (Deck Detail)** | Mở deck cá nhân & deck hệ thống (`isSystem = true`); phân trang `page=2`; mở deck trống | `200` đầy đủ `{ deck, stats, words }` + `meta`; deck hệ thống mở 100% từ và ẩn nút thêm/sửa/xóa trên UI |
| **VOCAB-04 (Search & Filter)** | Tìm tiếng Anh (`resil`), tiếng Việt có dấu kèm từ ngắn (`bền bỉ`, `go`), lọc `MASTERED`/`UNLEARNED`/`ALL`, kết hợp tìm kiếm + lọc + sắp xếp | Trả đúng kết quả khớp cả `FULLTEXT` lẫn fallback `LIKE`; `stats` giữ tổng cả deck, `meta.total` theo bộ lọc |
| **VOCAB-05 (Single Word)** | Thêm từ đầy đủ ký tự IPA & tiếng Việt `utf8mb4`; validate thiếu `term`/`meaning`/URL lỗi; thêm từ trùng `term` khác hoa/thường khi `allowDuplicate=false` vs `true` | `201`; `400`; `409` kèm `existingWord` khi `false`, `201` khi `true` |
| **VOCAB-06 (Bulk Add)** | Parse Paste (`Tab`/`-`/`|`/` ,`), CSV UTF-8 có ngoặc kép & BOM, JSON; lỗi từng dòng trên preview; gọi `POST .../words/bulk` với `skip`, `overwrite`, `allow`; mảng rỗng hoặc `501` từ; FE tự tách `>500` từ thành nhiều batch | `201` trả đúng `{ insertedCount, updatedCount, skippedCount }`; `400` khi rỗng hoặc `>500` từ |
| **VOCAB-07 (Edit/Delete Words)** | Sửa nội dung từ giữ nguyên `user_word_progress` và reset `audioUrl` `/uploads/tts/...` khi đổi `term`; xóa 1 từ; xóa nhiều từ `DELETE .../words/bulk`; chặn sửa/xóa từ hệ thống | `200`; `deletedCount` chính xác; `403` cho từ hệ thống |
| **VOCAB-08 (Manual Mastery)** | Đánh dấu `mastered: true` và `false` trên cả từ cá nhân và từ hệ thống; kiểm tra độc lập giữa 2 tài khoản khác nhau | `true` → `MASTERED, isManualMastered=true, srsLevel=5, nextReviewAt=+30d`; `false` → `UNLEARNED, srsLevel=0, nextReviewAt=NOW()`; không tác động user khác |
| **VOCAB-09 (Global `/words`)** | Liệt kê mặc định từ cá nhân; bật `includeSystem=true`; lọc theo `folderId`/`deckId`/`status`; thao tác TTS/mastery/sửa/xóa tại chỗ; kiểm tra slot mở rộng `WordsToolbarAiSlot` | `200` kèm `deckTitle`, cập nhật trực tiếp không reload trang |
| **VOCAB-10 (Edge TTS & Cache)** | Gọi `POST /tts/synthesize` lần 1 (`cached: false`) tạo tệp `<sha256>.mp3`; gọi lần 2 cùng `(text, voice, speed)` trả `cached: true` không gọi provider; validate `text` rỗng/`>300`, `voice` sai, `speed` ngoài `[0.75, 2.0]` | `200` tạo đúng tệp trong `uploads/tts/`; `400` khi đầu vào lỗi; không thể path traversal |
| **VOCAB-11 (TTS Fallback)** | API trả `503`/mất mạng → tự chuyển `window.speechSynthesis` đúng `lang` (`en-US`/`en-GB`) và `rate`; bấm nút loa từ B khi từ A đang phát; khi không có `speechSynthesis` | Dừng từ A ngay lập tức; fallback phát bình thường không crash; hiện toast nhẹ khi cả 2 đều không khả dụng |

---

## 9. Rủi ro và giả định

### 9.1. Rủi ro & Biện pháp giảm thiểu

| Rủi ro | Mức độ | Biện pháp giảm thiểu |
| :--- | :--- | :--- |
| **MySQL InnoDB Full-Text bỏ sót từ ngắn `< 3` ký tự** (ví dụ `"bền bỉ"`, `"go"`, `"ăn"`) | Cao | `fulltext-search.util.ts` kiểm tra độ dài từng token UTF-8; tự động dùng `LIKE` tham số hóa khi có token `< 3` ký tự hoặc khi truy vấn `FULLTEXT` trả 0 kết quả. |
| **Ghi đè hỏng file MP3 khi 2 request cùng sinh TTS cho 1 từ chưa có cache** | Trung bình | `TtsService` sử dụng `inFlightMap: Map<string, Promise<string>>` theo `cacheKey` (single-flight) kết hợp ghi ra tệp tạm `<hash>.<pid>.tmp` rồi `fs.rename` nguyên tử sang `<hash>.mp3`. |
| **Thư viện `msedge-tts` thay đổi giao thức hoặc bị chặn mạng trên máy người dùng** | Trung bình | Bọc sau interface `TtsProvider` với timeout `8s`, trả `503` để Frontend tự động chuyển sang Web Speech API không gián đoạn việc học; dễ thay thế provider về sau mà không đổi controller/service. |
| **Truy vấn N+1 khi tính thống kê tiến độ cho danh sách nhiều bộ từ (`/decks`)** | Trung bình | Chỉ gom nhóm thống kê (`GROUP BY deck_id, mastery_status`) đúng 1 câu truy vấn cho tập `deckIds` của trang hiện tại (`≤ 100` deck). |
| **Xung đột nhẹ trên file `apps/web/src/lib/tts-player.ts` với test của `SETUP`/`AUTH`** | Thấp | Giữ nguyên toàn bộ chữ ký hàm export hiện có của `tts-player.ts` (tương thích ngược với `SETUP` và nút Nghe thử ở `/settings` của `AUTH`), chạy lại `tts-player.test.ts` sau khi cập nhật. |
| **Tệp CSV từ Excel trên Windows có ký tự BOM (`\uFEFF`) và dòng xuống dòng `\r\n`** | Thấp | `bulk-parser.ts` tự lột BOM đầu tệp, chuẩn hóa `\r\n` → `\n` và parse đúng chuẩn RFC 4180 (giữ nguyên dấu phẩy nằm trong ngoặc kép `"kiên cường, bền bỉ"`). |

### 9.2. Giả định

1. **Giới hạn độ dài trường `ipa` chốt `≤ 120` ký tự:** Cột `words.ipa` trong `SETUP.md` là `VARCHAR(120)` (trong khi `stories/VOCAB.md` ghi nháp `≤ 150`). Module **VOCAB** validate tối đa `120` ký tự ở cả DTO Backend và Zod Frontend để khớp 100% schema DB, tránh lỗi cắt chuỗi MySQL mà không cần sửa `schema.prisma`.
2. **Định dạng đường dẫn chuẩn cho TTS là `POST /api/v1/tts/synthesize`:** Thống nhất theo `VOCAB-10` (thay cho đường dẫn ví dụ ở `SETUP.md`), đồng thời cập nhật `apps/web/src/lib/tts-player.ts` để toàn bộ ứng dụng (`VOCAB`, `AUTH`, `SRS_PRACTICE`, `PRACTICE_MODES`) dùng chung một hợp đồng TTS duy nhất.
3. **Chế độ Mock TTS qua biến môi trường `TTS_MOCK=true`:** Khi chạy test tự động hoặc chạy phát triển không có Internet, Backend tự nạp `MockTtsProvider` để sinh tệp MP3 hợp lệ và kiểm chứng trọn vẹn cơ chế cache trên đĩa `website/uploads/tts/`.
4. **Hành vi `audio_url` trên bảng `words` khi sinh TTS:** Chỉ tự động lưu `words.audio_url` khi gọi `POST /tts/synthesize` có kèm `wordId`, từ đó thuộc bộ từ cá nhân của người dùng hiện tại, `word.audioUrl` đang là `null` và `normalizedText` khớp với `word.term` (tránh việc bấm nghe câu ví dụ `exampleEn` ghi đè nhầm `audio_url` của từ vựng chính).
5. **Tỷ lệ phần trăm tiến độ (`progressPct`):** Tính theo `Math.round((masteredWords / totalWords) * 100)` (trả về `0` khi `totalWords === 0`) để thống nhất hiển thị số nguyên `0..100` trên thanh tiến độ ở `/decks`, `/decks/[deckId]`, `ROADMAPS` và `DASHBOARD`.
6. **Không sửa `schema.prisma` và không thêm dependency mới:** Toàn bộ tính năng của `VOCAB` chạy trên schema 16 bảng và bộ thư viện đã cài sẵn ở `SETUP` (parser CSV/Paste/JSON viết thuần TypeScript gọn nhẹ, không phụ thuộc gói ngoài).

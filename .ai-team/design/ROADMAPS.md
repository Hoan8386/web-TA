# Thiết kế Kiến trúc & Kỹ thuật — Module ROADMAPS (Lộ trình học tập)

> **Tham chiếu:** `.ai-team/PROJECT.md`, `.ai-team/stories/ROADMAPS.md`, `.ai-team/design/SETUP.md`, `.ai-team/design/AUTH.md`, `docs/01-tech-stack.md` – `docs/04-api-design.md`.
> **Phạm vi mã nguồn:** Toàn bộ mã nguồn nằm trong `website/` (`packages/shared`, `apps/api/src/modules/roadmaps/`, `apps/web/src/`). Không có bất kỳ logic thương mại hóa nào (không VIP/PRO, không Paywall, không khóa Deck tuần tự, không giới hạn số lộ trình ghim).

---

## 1. Tổng quan giải pháp

Module **ROADMAPS** cung cấp trải nghiệm khám phá, lọc tìm kiếm, theo dõi tiến độ cá nhân hóa và ghim các lộ trình học từ vựng (IELTS, TOEIC, THPT, SAT, Chuyên ngành, Giao tiếp...) trong **Personal Vocabulary App**:

- **Mở khóa 100% học liệu (Non-commercial by design):** Toàn bộ lộ trình đã xuất bản (`is_published = true`) và mọi bộ từ (`decks`) bên trong đều mở sẵn 100% cho mọi người dùng đã đăng nhập — không kiểm tra gói VIP/PRO, không khóa theo thứ tự hoàn thành Deck trước.
- **Tính toán tiến độ & SRS chính xác, không N+1:** Backend sử dụng truy vấn tổng hợp theo lô (`GROUP BY` qua `Prisma.sql` / `$queryRaw`) trên các bảng `roadmaps`, `user_pinned_roadmaps`, `decks`, `words` và `user_word_progress`, cô lập tuyệt đối theo `userId` từ `@CurrentUser()`. Mọi chỉ số `totalWords`, `masteredWords`, `learningWords`, `unlearnedWords`, `progressPct` (`0..100`) và `dueCount` đều được tính từ một nguồn sự thật duy nhất (`user_word_progress`).
- **Tích hợp sạch với các module lân cận (Loose Coupling):**
  - **Với `AUTH`:** Toàn bộ endpoint dùng `JwtAuthGuard` toàn cục từ `SETUP` và đọc định danh người học qua `@CurrentUser()`.
  - **Với `VOCAB`:** Mỗi thẻ Deck trên `/roadmap/[slug]` điều hướng sang `/decks/<deckId>` để xem bảng từ và nghe phát âm TTS.
  - **Với `SRS_PRACTICE`:** Nút **Ôn tập SRS** và **Luyện tập** điều hướng qua Query Params chuẩn (`/practice?roadmapId=<id>&mode=srs`, `/practice?roadmapId=<id>`, `/practice?deckId=<deckId>&roadmapId=<id>`).
  - **Với `ADMIN`:** `ROADMAPS` chỉ đọc dữ liệu lộ trình đã xuất bản (`is_published = true`) và ghi trạng thái ghim cá nhân (`user_pinned_roadmaps`); toàn bộ CRUD lộ trình và bộ từ chuẩn thuộc `ADMIN`.
  - **Với `DASHBOARD`:** `ROADMAPS` xuất sẵn hook `usePinnedRoadmaps` tại `features/roadmaps/` và component `PinnedRoadmapsWidget` tại `components/roadmaps/` để trang chủ `/home` nhúng trực tiếp mà không trùng lặp logic.

```mermaid
flowchart LR
    subgraph Web["@vocab/web (Next.js 15)"]
        RPage["/roadmaps\nDanh sách & Bộ lọc"]
        DPage["/roadmap/[slug]\nChi tiết & Deck mở 100%"]
        Widget["PinnedRoadmapsWidget\n(Tái sử dụng cho /home)"]
        Hooks["features/roadmaps/\nTanStack Query Hooks"]
        RPage --> Hooks
        DPage --> Hooks
        Widget --> Hooks
    end

    subgraph API["@vocab/api (NestJS 11)"]
        Ctrl["RoadmapsController\nJwtAuthGuard + @CurrentUser()"]
        Svc["RoadmapsService\nBatch Aggregation & Pin Toggle"]
        Ctrl --> Svc
    end

    subgraph DB["MySQL 8.0+ (Prisma ORM)"]
        T1[("roadmaps")]
        T2[("user_pinned_roadmaps")]
        T3[("decks")]
        T4[("words")]
        T5[("user_word_progress")]
    end

    Hooks -->|"REST /api/v1/roadmaps*"| Ctrl
    Svc --> T1 & T2 & T3 & T4 & T5
    DPage -.->|"Xem từ"| VocabRoute["/decks/[deckId]\n(Module VOCAB)"]
    DPage -.->|"Ôn SRS / Luyện tập"| PracticeRoute["/practice?roadmapId=...\n(Module SRS_PRACTICE)"]
```

---

## 2. Data model (bảng, trường, quan hệ)

Module **ROADMAPS** sử dụng trực tiếp **5 bảng** đã được định nghĩa hoàn chỉnh ở module `SETUP` (`website/database/schema.sql` và `website/apps/api/prisma/schema.prisma`, engine `InnoDB`, charset `utf8mb4`, collation `utf8mb4_unicode_ci`). **Không cần thêm bảng hay sửa cột nào trong schema DB.**

### 2.1 Sơ đồ quan hệ thực thể (ERD phạm vi ROADMAPS)

```mermaid
erDiagram
    users ||--o{ user_pinned_roadmaps : "pins"
    roadmaps ||--o{ user_pinned_roadmaps : "pinned_by"
    roadmaps ||--o{ decks : "contains (sort_order)"
    decks ||--o{ words : "contains"
    users ||--o{ user_word_progress : "tracks"
    words ||--o{ user_word_progress : "progress_of"

    roadmaps {
        varchar36 id PK
        varchar120 slug UK
        varchar200 title
        text description
        varchar64 category
        varchar32 level
        varchar500 cover_image
        tinyint1 is_published
        datetime3 created_at
        datetime3 updated_at
    }

    user_pinned_roadmaps {
        varchar36 user_id PK_FK
        varchar36 roadmap_id PK_FK
        datetime3 pinned_at
    }

    decks {
        varchar36 id PK
        varchar36 roadmap_id FK
        varchar200 title
        text description
        varchar500 cover_image
        int sort_order
        tinyint1 is_system
    }

    words {
        varchar36 id PK
        varchar36 deck_id FK
        varchar200 term
        varchar500 meaning
    }

    user_word_progress {
        varchar36 id PK
        varchar36 user_id FK
        varchar36 word_id FK
        tinyint srs_level
        enum mastery_status
        tinyint1 is_manual_mastered
        datetime3 next_review_at
    }
```

### 2.2 Chi tiết các bảng & quyền đọc/ghi của module ROADMAPS

| Bảng MySQL | Model Prisma | Quyền của `ROADMAPS` | Trường trọng tâm & Index sử dụng |
| :--- | :--- | :--- | :--- |
| `roadmaps` | `Roadmap` | **Chỉ đọc** | `id`, `slug` (`UNIQUE`), `title`, `description`, `category`, `level`, `cover_image` (`coverImage`), `is_published` (`isPublished`), `created_at`. Index: `idx_roadmaps_category_published (category, is_published)`. |
| `user_pinned_roadmaps` | `UserPinnedRoadmap` | **Đọc / Ghi / Xóa** | Khóa chính tổng hợp `(user_id, roadmap_id)` (`@@id([userId, roadmapId])`), `pinned_at` (`pinnedAt`). FK `ON DELETE CASCADE` tới `users.id` và `roadmaps.id`. |
| `decks` | `Deck` | **Chỉ đọc** | `id`, `roadmap_id` (`roadmapId`), `title`, `description`, `cover_image` (`coverImage`), `sort_order` (`sortOrder`), `is_system` (`isSystem`). Index: `idx_decks_roadmap_sort (roadmap_id, sort_order)`. |
| `words` | `Word` | **Chỉ đọc (đếm tổng hợp)** | `id`, `deck_id` (`deckId`). Index: `idx_words_deck_sort (deck_id, sort_order)`. |
| `user_word_progress` | `UserWordProgress` | **Chỉ đọc (tổng hợp theo `user_id`)** | `user_id` (`userId`), `word_id` (`wordId`), `mastery_status` (`masteryStatus`), `is_manual_mastered` (`isManualMastered`), `next_review_at` (`nextReviewAt`). Unique: `uq_user_word_progress_user_word (user_id, word_id)`. Index: `idx_user_word_progress_srs (user_id, next_review_at, srs_level)`. |

### 2.3 Quy tắc tính toán chỉ số tiến độ & SRS (`Progress Calculation`)

Áp dụng thống nhất ở cả cấp **Deck** và cấp **Roadmap** cho `userId` hiện tại tại thời điểm UTC `now`:

1. `totalWords`: Tổng số bản ghi trong `words` thuộc phạm vi (`w.deck_id = d.id` với Deck; mọi Deck có `d.roadmap_id = r.id` với Roadmap).
2. `masteredWords`: Số từ có bản ghi `user_word_progress` của `userId` thỏa `mastery_status = 'MASTERED' OR is_manual_mastered = 1`.
3. `learningWords`: Số từ có bản ghi `user_word_progress` của `userId` thỏa `mastery_status = 'LEARNING' AND is_manual_mastered = 0`.
4. `unlearnedWords`: `Math.max(0, totalWords - masteredWords - learningWords)` (gồm từ chưa có dòng `user_word_progress` và từ có `mastery_status = 'UNLEARNED'`, `is_manual_mastered = 0`).
5. `progressPct`: Nếu `totalWords === 0` thì trả về `0`; ngược lại `Math.min(100, Math.max(0, Math.round((masteredWords / totalWords) * 100)))`.
6. `dueCount`: Số từ có bản ghi `user_word_progress` của `userId` thỏa `next_review_at IS NOT NULL AND next_review_at <= now` (kể cả từ `Lv5` đã đến chu kỳ ôn 30 ngày; từ chưa học không có bản ghi `user_word_progress` không tính vào `dueCount`).

> **Đảm bảo tính nhất quán:** Ở màn chi tiết lộ trình (`GET /api/v1/roadmaps/:slug`), các chỉ số tổng của lộ trình (`totalWords`, `masteredWords`, `learningWords`, `unlearnedWords`, `dueCount`) được cộng trực tiếp từ danh sách `decks` đã tổng hợp, đảm bảo tổng các Deck luôn khớp 100% với tổng lộ trình và không bao giờ chia cho `0`.

---

## 3. API (`/api/v1/roadmaps`)

Tuân thủ chuẩn chung trong `.ai-team/design/SETUP.md`:
- **Base URL:** `/api/v1`
- **Bảo vệ:** Toàn bộ endpoint của module mặc định đi qua `JwtAuthGuard` toàn cục (`Authorization: Bearer <accessToken>`). Không gắn `@Public()`, không gắn `AdminGuard`.
- **Chuẩn Response thành công:** `{ "success": true, "data": <T>, "meta"?: { "page", "limit", "total", "totalPages" } }` (qua `ResponseInterceptor` và `paginatedResponse()` của `SETUP`).
- **Chuẩn Response lỗi:** `{ "success": false, "error": { "code": "<ErrorCode>", "message": "<Thông báo tiếng Việt>", "details"?: [...] } }`.

### 3.1 Bảng tổng hợp Endpoint

| # | Method | Path | Guard | Mô tả |
| :- | :--- | :--- | :--- | :--- |
| 1 | `GET` | `/api/v1/roadmaps` | `JwtAuthGuard` | Lấy danh sách lộ trình đã xuất bản kèm tiến độ cá nhân, hỗ trợ lọc `category`, `level`, `search`, `pinnedOnly` và phân trang |
| 2 | `GET` | `/api/v1/roadmaps/meta/filters` | `JwtAuthGuard` | Lấy danh sách `categories` và `levels` hiện có từ các lộ trình đã xuất bản để hiển thị bộ lọc động trên UI |
| 3 | `GET` | `/api/v1/roadmaps/:slug` | `JwtAuthGuard` | Lấy chi tiết lộ trình theo `slug`, tổng hợp tiến độ toàn lộ trình và danh sách đầy đủ Deck con (mở 100%, sắp theo `sortOrder ASC, id ASC`) |
| 4 | `POST` | `/api/v1/roadmaps/:id/pin` | `JwtAuthGuard` | Ghim hoặc bỏ ghim (toggle) lộ trình cho người dùng hiện tại |

> **Lưu ý thứ tự khai báo Route trong NestJS Controller:** `@Get('meta/filters')` được khai báo trước `@Get(':slug')` (và dùng 2 phân đoạn đường dẫn) nên không bao giờ xung đột với `:slug`.

---

### 3.2 Chi tiết từng Endpoint

#### 1. `GET /api/v1/roadmaps`
- **Query Params (`QueryRoadmapsDto`):**
  | Tham số | Kiểu | Mặc định | Validate | Mô tả |
  | :--- | :--- | :--- | :--- | :--- |
  | `category` | `string` | `undefined` | `trim()`, tối đa `50` ký tự (chuỗi rỗng sau trim → bỏ qua) | Lọc chính xác theo `roadmaps.category` |
  | `level` | `string` | `undefined` | `trim()`, tối đa `50` ký tự (chuỗi rỗng sau trim → bỏ qua) | Lọc chính xác theo `roadmaps.level` |
  | `search` | `string` | `undefined` | `trim()`, tối đa `100` ký tự (chuỗi chỉ gồm khoảng trắng → bỏ qua) | Tìm kiếm không phân biệt hoa/thường trên `title` và `description` (UTF-8) |
  | `pinnedOnly` | `boolean` | `false` | Chỉ nhận `'true'`, `'false'`, `true`, `false` (custom `@Transform` an toàn, không dùng `Boolean()` mặc định) | Khi `true`, chỉ trả về lộ trình đã ghim của user hiện tại (vẫn phải `is_published = true`), sắp theo `pinned_at DESC` |
  | `page` | `number` | `1` | Số nguyên `>= 1` | Trang hiện tại |
  | `limit` | `number` | `20` | Số nguyên trong `[1, 50]` | Số bản ghi mỗi trang |

- **Quy tắc sắp xếp:**
  - Khi `pinnedOnly = true`: `upr.pinned_at DESC, r.id ASC`.
  - Khi `pinnedOnly = false` (mặc định): `(upr.pinned_at IS NOT NULL) DESC, upr.pinned_at DESC, r.created_at DESC, r.title ASC`.

- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "11111111-1111-4111-8111-111111111111",
        "slug": "ielts-academic-core",
        "title": "IELTS Academic Core Band 6.5+",
        "description": "Bộ từ vựng học thuật cốt lõi cho kỳ thi IELTS.",
        "category": "IELTS",
        "level": "B2-C1",
        "coverImage": null,
        "deckCount": 2,
        "totalWords": 12,
        "masteredWords": 4,
        "learningWords": 3,
        "unlearnedWords": 5,
        "progressPct": 33,
        "dueCount": 2,
        "isPinned": true,
        "pinnedAt": "2026-12-08T13:20:00.000Z"
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 2,
      "totalPages": 1
    }
  }
  ```

- **Mã lỗi:**
  - `400 VALIDATION_ERROR`: Tham số truy vấn sai kiểu, `search > 100` ký tự, `category`/`level > 50` ký tự, `page < 1`, `limit < 1` hoặc `limit > 50`, `pinnedOnly` không phải boolean hợp lệ.
  - `401 UNAUTHORIZED`: Thiếu hoặc sai Access Token.

---

#### 2. `GET /api/v1/roadmaps/meta/filters`
- **Request:** Không có tham số.
- **Logic:** Truy vấn các giá trị `DISTINCT category` (khác rỗng) và `DISTINCT level` (khác `NULL`/rỗng) từ bảng `roadmaps` nơi `is_published = 1`, sắp xếp bảng chữ cái tăng dần.
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "categories": ["IELTS", "TOEIC"],
      "levels": ["B1-B2", "B2-C1"]
    }
  }
  ```
- **Mã lỗi:**
  - `401 UNAUTHORIZED`: Thiếu hoặc sai Access Token.

---

#### 3. `GET /api/v1/roadmaps/:slug`
- **Path Params:** `slug` (`string`, độ dài `1..120`, tự `trim()`).
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "id": "11111111-1111-4111-8111-111111111111",
      "slug": "ielts-academic-core",
      "title": "IELTS Academic Core Band 6.5+",
      "description": "Bộ từ vựng học thuật cốt lõi cho kỳ thi IELTS.",
      "category": "IELTS",
      "level": "B2-C1",
      "coverImage": null,
      "isPinned": true,
      "pinnedAt": "2026-12-08T13:20:00.000Z",
      "totalDecks": 2,
      "totalWords": 12,
      "masteredWords": 4,
      "learningWords": 3,
      "unlearnedWords": 5,
      "progressPct": 33,
      "dueCount": 2,
      "decks": [
        {
          "id": "22222222-2222-4222-8222-222222222221",
          "title": "Unit 1: Environment & Sustainability",
          "description": "Từ vựng chủ đề môi trường và phát triển bền vững.",
          "coverImage": null,
          "sortOrder": 0,
          "isSystem": true,
          "totalWords": 6,
          "masteredWords": 4,
          "learningWords": 1,
          "unlearnedWords": 1,
          "progressPct": 67,
          "dueCount": 1
        },
        {
          "id": "22222222-2222-4222-8222-222222222222",
          "title": "Unit 2: Technology & Innovation",
          "description": "Từ vựng chủ đề công nghệ và đổi mới sáng tạo.",
          "coverImage": null,
          "sortOrder": 1,
          "isSystem": true,
          "totalWords": 6,
          "masteredWords": 0,
          "learningWords": 2,
          "unlearnedWords": 4,
          "progressPct": 0,
          "dueCount": 1
        }
      ]
    }
  }
  ```
- **Mã lỗi:**
  - `401 UNAUTHORIZED`: Thiếu hoặc sai Access Token.
  - `404 NOT_FOUND`: Không tồn tại lộ trình với `slug` tương ứng hoặc lộ trình có `is_published = false` (`"Không tìm thấy lộ trình học"`).

---

#### 4. `POST /api/v1/roadmaps/:id/pin`
- **HTTP Status thành công:** **`200 OK`** (gắn tường minh `@HttpCode(HttpStatus.OK)` trên controller).
- **Path Params:** `id` (`string` — ID của lộ trình).
- **Request Body:** Không yêu cầu body.
- **Response `200 OK` (khi vừa ghim):**
  ```json
  {
    "success": true,
    "data": {
      "roadmapId": "11111111-1111-4111-8111-111111111111",
      "isPinned": true,
      "pinnedAt": "2026-12-08T13:25:00.000Z"
    }
  }
  ```
- **Response `200 OK` (khi vừa bỏ ghim):**
  ```json
  {
    "success": true,
    "data": {
      "roadmapId": "11111111-1111-4111-8111-111111111111",
      "isPinned": false,
      "pinnedAt": null
    }
  }
  ```
- **Mã lỗi:**
  - `401 UNAUTHORIZED`: Thiếu hoặc sai Access Token.
  - `404 NOT_FOUND`: `id` không tồn tại trong bảng `roadmaps` hoặc lộ trình có `is_published = false` (`"Không tìm thấy lộ trình học"`).

---

## 4. Luồng xử lý chính

### 4.1 Luồng truy vấn danh sách lộ trình không N+1 (`GET /api/v1/roadmaps`)

```mermaid
sequenceDiagram
    participant FE as Web (/roadmaps hoặc /home)
    participant Ctrl as RoadmapsController
    participant Svc as RoadmapsService
    participant DB as MySQL 8.0 (Prisma)

    FE->>Ctrl: GET /api/v1/roadmaps?category=IELTS&search=core&page=1&limit=20
    Ctrl->>Svc: findAll(currentUser.id, queryDto)
    Note over Svc: 1. Chuẩn hóa filter, escape ký tự %, _, \ cho LIKE
    Svc->>DB: Query 1: COUNT(*) roadmaps (is_published=1 + filter + JOIN user_pinned_roadmaps nếu pinnedOnly)
    DB-->>Svc: total
    alt total === 0 hoặc offset >= total
        Svc-->>Ctrl: paginatedResponse([], { page, limit, total })
    else có kết quả
        Svc->>DB: Query 2: SELECT trang hiện tại (LEFT/INNER JOIN user_pinned_roadmaps ORDER BY pinned_at DESC, created_at DESC LIMIT/OFFSET)
        DB-->>Svc: roadmapRows[]
        Svc->>DB: Query 3 (Batch GROUP BY): Tổng hợp deckCount, totalWords, masteredWords, learningWords, dueCount cho roadmapIds[] theo userId & now
        DB-->>Svc: statsRows[]
        Note over Svc: Ép kiểu Number() từ BigInt/Decimal, tính unlearnedWords & progressPct (0 khi totalWords=0)
        Svc-->>Ctrl: paginatedResponse(items, { page, limit, total })
    end
    Ctrl-->>FE: 200 { success: true, data: [...], meta: { page, limit, total, totalPages } }
```

**Truy vấn tổng hợp theo lô (Query 3 — chạy đúng 1 lần cho cả trang):**
```sql
SELECT
  d.roadmap_id AS roadmapId,
  COUNT(DISTINCT d.id) AS deckCount,
  COUNT(w.id) AS totalWords,
  COALESCE(SUM(CASE WHEN uwp.mastery_status = 'MASTERED' OR uwp.is_manual_mastered = 1 THEN 1 ELSE 0 END), 0) AS masteredWords,
  COALESCE(SUM(CASE WHEN uwp.mastery_status = 'LEARNING' AND COALESCE(uwp.is_manual_mastered, 0) = 0 THEN 1 ELSE 0 END), 0) AS learningWords,
  COALESCE(SUM(CASE WHEN uwp.next_review_at IS NOT NULL AND uwp.next_review_at <= ? THEN 1 ELSE 0 END), 0) AS dueCount
FROM decks d
LEFT JOIN words w ON w.deck_id = d.id
LEFT JOIN user_word_progress uwp ON uwp.word_id = w.id AND uwp.user_id = ?
WHERE d.roadmap_id IN (...)
GROUP BY d.roadmap_id
```
- Vì `(user_id, word_id)` là `UNIQUE` trong `user_word_progress`, mỗi bản ghi `words` chỉ khớp tối đa 1 dòng `uwp` theo `user_id` → không bị nhân bản hàng khi `COUNT`/`SUM`.
- Nếu một lộ trình chưa có Deck nào (không xuất hiện trong kết quả `GROUP BY`), service tự gán giá trị mặc định toàn `0`.

### 4.2 Luồng xem chi tiết lộ trình & toàn bộ Deck mở 100% (`GET /api/v1/roadmaps/:slug`)

1. Tìm lộ trình với `where: { slug, isPublished: true }` kèm thông tin ghim của `userId` (`pinnedBy: { where: { userId } }`). Không tìm thấy → ném `NotFoundException('Không tìm thấy lộ trình học')` (`404`).
2. Lấy toàn bộ Deck con thuộc `roadmap.id`, sắp xếp `[{ sortOrder: 'asc' }, { id: 'asc' }]`.
3. Nếu `decks.length > 0`, chạy đúng **1 truy vấn tổng hợp theo lô** nhóm theo `w.deck_id` (`WHERE w.deck_id IN (...)`) để lấy `totalWords`, `masteredWords`, `learningWords`, `dueCount` cho từng Deck theo `userId` và thời điểm hiện tại `now`. (Bỏ qua truy vấn này nếu `decks.length === 0` để tránh lỗi cú pháp SQL `IN ()`.)
4. Ghép số liệu vào từng Deck (mặc định `0` cho Deck rỗng), tính `unlearnedWords` và `progressPct` của từng Deck.
5. Cộng dồn số liệu từ danh sách Deck để tạo tổng hợp cấp Roadmap (`totalDecks`, `totalWords`, `masteredWords`, `learningWords`, `unlearnedWords`, `progressPct`, `dueCount`).
6. Trả về `200 OK` — mọi Deck đều mở 100%, không gắn bất kỳ cờ khóa nào.

### 4.3 Luồng Ghim / Bỏ ghim lộ trình (`POST /api/v1/roadmaps/:id/pin`)

1. Kiểm tra tồn tại `roadmaps` với `id` và `isPublished = true`. Nếu không tồn tại hoặc chưa xuất bản → trả `404 NOT_FOUND`.
2. Thực thi trong `prisma.$transaction`:
   - Tìm bản ghi `user_pinned_roadmaps` theo khóa chính tổng hợp `userId_roadmapId: { userId, roadmapId: id }`.
   - Nếu đã tồn tại → xóa bản ghi và trả `{ roadmapId: id, isPinned: false, pinnedAt: null }`.
   - Nếu chưa tồn tại → chèn mới `(userId, roadmapId)` và trả `{ roadmapId: id, isPinned: true, pinnedAt: created.pinnedAt.toISOString() }`.
   - Trường hợp người dùng bấm đúp rất nhanh gây lỗi trùng khóa `P2002` khi chèn → đọc lại bản ghi vừa chèn hoặc trả trạng thái nhất quán thay vì `500`.
3. Phía Frontend (`useTogglePinRoadmap`):
   - Khi mutation thành công, gọi `queryClient.invalidateQueries({ queryKey: roadmapsKeys.all })` để đồng bộ tức thì đồng thời: danh sách `/roadmaps`, khu vực "Lộ trình đã ghim", trang chi tiết `/roadmap/[slug]` và widget `PinnedRoadmapsWidget` trên `/home`.
   - Hiển thị Toast thông báo ngắn (*"Đã ghim lộ trình lên đầu trang"* / *"Đã bỏ ghim lộ trình"*).

### 4.4 Luồng tương tác Frontend & Điều hướng liên Module

- **Trên `/roadmaps`:**
  - Người dùng nhập từ khóa vào ô tìm kiếm → debounce `300ms` → reset `page = 1` → gọi `useRoadmaps({ category, level, search, pinnedOnly, page, limit })`.
  - Khi chưa có bộ lọc tìm kiếm và người dùng có ít nhất 1 lộ trình đã ghim, hiển thị khối **"Lộ trình đã ghim"** (`PinnedRoadmapsWidget`) nổi bật ngay phía trên lưới danh sách tổng.
  - Khi bộ lọc không khớp kết quả nào → hiển thị thông báo *"Không tìm thấy lộ trình phù hợp"* kèm nút **"Xóa bộ lọc"** để đặt lại toàn bộ tham số về mặc định.
- **Trên `/roadmap/[slug]`:**
  - Nút **"Ôn tập SRS"** (hiển thị huy hiệu `N từ đến hạn` khi `dueCount > 0`; hiển thị phụ chú *"Không có từ đến hạn"* khi `dueCount === 0` và `totalWords > 0`) → điều hướng `/practice?roadmapId=<roadmapId>&mode=srs`.
  - Nút **"Luyện tập lộ trình"** → điều hướng `/practice?roadmapId=<roadmapId>`.
  - Khi lộ trình có `totalWords === 0`: vô hiệu hóa cả 2 nút trên kèm chú thích *"Lộ trình chưa có từ vựng"*.
  - Trên từng `RoadmapDeckCard`:
    - Nút **"Xem từ vựng"** → điều hướng `/decks/<deckId>` (luôn bật kể cả Deck có `0` từ).
    - Nút **"Luyện tập"** → điều hướng `/practice?deckId=<deckId>&roadmapId=<roadmapId>` (vô hiệu hóa kèm chú thích *"Bộ từ chưa có từ vựng"* khi `totalWords === 0`).
- **Tái sử dụng trên `/home` (`DASHBOARD`):**
  - Module `DASHBOARD` chỉ cần `import { PinnedRoadmapsWidget } from '@/components/roadmaps'` (và/hoặc `import { usePinnedRoadmaps } from '@/features/roadmaps'`) là có trọn vẹn danh sách lộ trình đã ghim, thanh tiến độ `%`, nút bỏ ghim, link chi tiết `/roadmap/[slug]`, nút Ôn tập SRS và trạng thái gợi ý đi tới `/roadmaps` khi chưa ghim lộ trình nào.

---

## 5. Danh sách file sẽ tạo / sửa

*(Đường dẫn tương đối tính từ thư mục gốc `website/`.)*

### 5.1 Gói dùng chung (`packages/shared`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `packages/shared/src/modules/roadmaps.types.ts` | Sửa (thay placeholder `SETUP`) | Định nghĩa `RoadmapProgressStats`, `RoadmapListItem`, `RoadmapDeckItem`, `RoadmapDetail`, `TogglePinRoadmapResponse`, `RoadmapFilterOptions`, `ListRoadmapsQuery`, `ROADMAPS_DEFAULT_LIMIT`, `ROADMAPS_MAX_LIMIT` |

### 5.2 Backend (`apps/api`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `apps/api/src/modules/roadmaps/roadmaps.module.ts` | Sửa (điền vào shell `SETUP`) | Đăng ký `RoadmapsController`, `RoadmapsService` (export `RoadmapsService` nếu cần dùng nội bộ) |
| `apps/api/src/modules/roadmaps/roadmaps.controller.ts` | Tạo mới | Các route `GET /roadmaps`, `GET /roadmaps/meta/filters`, `GET /roadmaps/:slug`, `POST /roadmaps/:id/pin` |
| `apps/api/src/modules/roadmaps/roadmaps.service.ts` | Tạo mới | Nghiệp vụ lọc/tìm kiếm/phân trang, truy vấn tổng hợp theo lô (tránh N+1), chi tiết lộ trình, toggle pin trong transaction |
| `apps/api/src/modules/roadmaps/roadmaps.utils.ts` | Tạo mới | Hàm thuần `calculateRoadmapStats`, `calculateProgressPct`, `escapeSqlLikePattern` để dễ kiểm thử đơn vị |
| `apps/api/src/modules/roadmaps/dto/query-roadmaps.dto.ts` | Tạo mới | Validation DTO cho query params (`category`, `level`, `search`, `pinnedOnly`, `page`, `limit`) |
| `apps/api/src/modules/roadmaps/__tests__/roadmaps.utils.spec.ts` | Tạo mới | Unit test cho công thức tính tiến độ `%`, xử lý `0` từ, `isManualMastered`, `escapeSqlLikePattern` |
| `apps/api/src/modules/roadmaps/__tests__/roadmaps.service.spec.ts` | Tạo mới | Unit test đầy đủ cho `RoadmapsService` (lọc, search, ẩn bản nháp, cô lập user, toggle pin, 404, 0 từ/0 deck) |
| `apps/api/src/modules/roadmaps/__tests__/roadmaps.integration.spec.ts` | Tạo mới | Integration test (Supertest) kiểm tra trọn bộ 4 endpoint, `JwtAuthGuard` (`401`), `ValidationPipe` (`400`), `404` và định dạng response chuẩn |

### 5.3 Frontend (`apps/web`)
| File | Thao tác | Mô tả |
| :--- | :--- | :--- |
| `apps/web/src/features/roadmaps/roadmaps.keys.ts` | Tạo mới | Khóa cache TanStack Query (`roadmapsKeys`) |
| `apps/web/src/features/roadmaps/roadmaps.api.ts` | Tạo mới | Các hàm gọi REST API `/roadmaps`, `/roadmaps/meta/filters`, `/roadmaps/:slug`, `/roadmaps/:id/pin` qua `apiClient` |
| `apps/web/src/features/roadmaps/roadmaps.schemas.ts` | Tạo mới | Zod schema kiểm tra tham số lọc tìm kiếm lộ trình |
| `apps/web/src/features/roadmaps/roadmaps.hooks.ts` | Tạo mới | `useRoadmaps`, `usePinnedRoadmaps`, `useRoadmapDetail`, `useRoadmapFilters`, `useTogglePinRoadmap` |
| `apps/web/src/features/roadmaps/roadmaps.utils.ts` | Tạo mới | Helper định dạng tiến độ, nhãn `dueCount`, xây dựng URL điều hướng `/decks/[deckId]` và `/practice?...` |
| `apps/web/src/features/roadmaps/index.ts` | Tạo mới | Barrel export công khai cho trang nội bộ và module `DASHBOARD` |
| `apps/web/src/components/roadmaps/RoadmapProgressBar.tsx` | Tạo mới | Thanh tiến độ `%` phong cách vở ghi chép (Light/Dark mode, chống `NaN%`) |
| `apps/web/src/components/roadmaps/PinRoadmapButton.tsx` | Tạo mới | Nút Ghim / Đã ghim tái sử dụng có trạng thái loading và accessibility (`aria-pressed`) |
| `apps/web/src/components/roadmaps/RoadmapCard.tsx` | Tạo mới | Thẻ lộ trình hiển thị trên `/roadmaps` (không có nhãn VIP/khóa) |
| `apps/web/src/components/roadmaps/PinnedRoadmapsWidget.tsx` | Tạo mới | Widget lộ trình đã ghim dùng trên đầu `/roadmaps` và tái sử dụng trực tiếp trên `/home` (`DASHBOARD`) |
| `apps/web/src/components/roadmaps/RoadmapFilterBar.tsx` | Tạo mới | Thanh tìm kiếm debounce 300ms, lọc `category`, lọc `level`, bật/tắt `Đã ghim`, nút `Xóa bộ lọc` |
| `apps/web/src/components/roadmaps/RoadmapPagination.tsx` | Tạo mới | Điều hướng phân trang theo `PaginationMeta` |
| `apps/web/src/components/roadmaps/RoadmapDetailHeader.tsx` | Tạo mới | Phần đầu trang `/roadmap/[slug]` với tiến độ tổng, nút ghim, nút **Ôn tập SRS** (kèm huy hiệu `dueCount`) & **Luyện tập lộ trình** |
| `apps/web/src/components/roadmaps/RoadmapDeckCard.tsx` | Tạo mới | Thẻ bộ từ mở 100% theo `sortOrder`, hiển thị `masteredWords / totalWords`, thanh `%`, `dueCount`, nút **Xem từ vựng** & **Luyện tập** |
| `apps/web/src/components/roadmaps/RoadmapSkeletons.tsx` | Tạo mới | Khung Skeleton cho danh sách lộ trình, widget ghim và chi tiết lộ trình |
| `apps/web/src/components/roadmaps/index.ts` | Tạo mới | Barrel export công khai cho module `DASHBOARD` |
| `apps/web/src/app/(dashboard)/roadmaps/page.tsx` | Tạo mới | Trang danh sách lộ trình `/roadmaps` |
| `apps/web/src/app/(dashboard)/roadmap/[slug]/page.tsx` | Tạo mới | Trang chi tiết lộ trình `/roadmap/[slug]` |
| `apps/web/src/features/roadmaps/__tests__/roadmaps.utils.test.ts` | Tạo mới | Vitest unit test cho helper tính toán & tạo URL điều hướng |
| `apps/web/src/components/roadmaps/__tests__/roadmaps-page.test.tsx` | Tạo mới | RTL test cho `/roadmaps` (hiển thị, lọc, tìm kiếm, xóa bộ lọc, phân trang, khu vực ghim, trạng thái rỗng/lỗi, không có VIP/khóa) |
| `apps/web/src/components/roadmaps/__tests__/roadmap-detail-page.test.tsx` | Tạo mới | RTL test cho `/roadmap/[slug]` (deck mở 100%, thứ tự `sortOrder`, nút Ôn SRS/Luyện tập/Xem từ, xử lý 0 từ, 404) |
| `apps/web/src/components/roadmaps/__tests__/pinned-roadmaps-widget.test.tsx` | Tạo mới | RTL test cho `PinnedRoadmapsWidget` (hiển thị lộ trình ghim, bỏ ghim, trạng thái chưa ghim dẫn tới `/roadmaps`) |

---

## 6. Thay đổi file chung

Module **ROADMAPS** được thiết kế gần như **không chạm bất kỳ file chung nào**, đảm bảo phát triển song song an toàn 100% với các module khác:

| File chung (thuộc `SETUP`) | Mức độ thay đổi | Chi tiết |
| :--- | :--- | :--- |
| `database/schema.sql` & `apps/api/prisma/schema.prisma` | **Không sửa** | Đã có sẵn đầy đủ 5 bảng `roadmaps`, `user_pinned_roadmaps`, `decks`, `words`, `user_word_progress` và các index cần thiết. |
| `apps/api/src/app.module.ts` | **Không sửa** | `SETUP` đã import sẵn `RoadmapsModule`. |
| `apps/api/package.json` & `apps/web/package.json` | **Không sửa** | `SETUP` đã cài sẵn toàn bộ thư viện (`@tanstack/react-query`, `zod`, `lucide-react`, `sonner`, `class-validator`, `class-transformer`...). |
| `packages/shared/src/index.ts` | **Không sửa** | `SETUP` đã re-export sẵn `./modules/roadmaps.types`. |
| `apps/web/src/components/layout/nav-items.ts` | **Không sửa** | `SETUP` đã khai báo sẵn mục menu **"Lộ trình"** trỏ tới `/roadmaps`. |
| `apps/web/src/lib/api-client.ts` | **Mặc định không sửa** (chỉ kiểm tra hàm đọc `meta`) | `roadmaps.api.ts` dùng hàm đọc phân trang sẵn có của `apiClient` (để lấy cả `data` và `meta`). Chỉ bổ sung 1 helper nhẹ (VD: `getWithMeta`) nếu phiên bản `api-client.ts` do `SETUP` triển khai chỉ trả về `data` mà chưa xuất `meta`. |

---

## 7. Task BACKEND và Task FRONTEND

### 7.1 Task SHARED (thực hiện đầu tiên)
- **Task S1 — Hợp đồng kiểu dữ liệu `@vocab/shared` (`roadmaps.types.ts`):**
  - Khai báo đầy đủ các interface/hằng số: `RoadmapProgressStats`, `RoadmapListItem`, `RoadmapDeckItem`, `RoadmapDetail`, `TogglePinRoadmapResponse`, `RoadmapFilterOptions`, `ListRoadmapsQuery`, `ROADMAPS_DEFAULT_LIMIT = 20`, `ROADMAPS_MAX_LIMIT = 50`.
  - Xác nhận `@vocab/shared` biên dịch sạch (`pnpm --filter @vocab/shared build` / `typecheck`).

### 7.2 Task BACKEND (`apps/api/src/modules/roadmaps/`)
- **Task BE-1 — Validation DTO & Pure Utilities (`query-roadmaps.dto.ts`, `roadmaps.utils.ts`):**
  - Cài đặt `QueryRoadmapsDto` xử lý `trim()` cho `category`/`level`/`search` (chuỗi toàn khoảng trắng chuyển về `undefined`), validate độ dài tối đa (`50`/`50`/`100`), parse `pinnedOnly` nghiêm ngặt (`'true'`/`'false'`/`boolean`), validate `page >= 1`, `limit` trong `[1, 50]`.
  - Cài đặt các hàm thuần tính tiến độ (`calculateProgressPct`, `buildProgressStats`), chống chia `0`, và `escapeSqlLikePattern`.
- **Task BE-2 — Nghiệp vụ danh sách, lọc, tìm kiếm & bộ lọc động (ROADMAPS-01, ROADMAPS-02, ROADMAPS-04, ROADMAPS-06):**
  - Cài đặt `findAll(userId, query)` trong `RoadmapsService`: luôn lọc `is_published = 1`, áp dụng đồng thời `category`, `level`, `search` (UTF-8 case-insensitive trên `title` và `description`), `pinnedOnly`, sắp xếp ưu tiên ghim (`pinned_at DESC`) rồi đến `created_at DESC`, chạy đúng 1 truy vấn tổng hợp theo lô cho cả trang (không N+1), trả về qua `paginatedResponse()`.
  - Cài đặt `getFilterOptions()` trả danh sách `categories` và `levels` duy nhất từ các lộ trình đã xuất bản.
- **Task BE-3 — Chi tiết lộ trình, danh sách Deck mở 100% & Ghim/Bỏ ghim (ROADMAPS-03, ROADMAPS-04, ROADMAPS-05, ROADMAPS-07, ROADMAPS-08):**
  - Cài đặt `findBySlug(userId, slug)`: ẩn bản nháp (`404`), lấy Deck sắp theo `sortOrder ASC, id ASC`, tổng hợp tiến độ & `dueCount` từng Deck bằng 1 truy vấn lô duy nhất (an toàn khi 0 Deck / 0 từ), cộng dồn số liệu cấp Roadmap.
  - Cài đặt `togglePin(userId, roadmapId)`: kiểm tra lộ trình tồn tại và `is_published = true` (`404`), thực thi toggle trong `prisma.$transaction`, xử lý race condition `P2002`.
- **Task BE-4 — Controller & Module wiring (`roadmaps.controller.ts`, `roadmaps.module.ts`):**
  - Nối đủ 4 endpoint vào `RoadmapsController` với `@CurrentUser()`, `@HttpCode(HttpStatus.OK)` cho `POST :id/pin`, khai báo `@Get('meta/filters')` trước `@Get(':slug')`.
  - Đăng ký `RoadmapsController` và `RoadmapsService` trong `RoadmapsModule`.
- **Task BE-5 — Kiểm thử tự động Backend (Unit + Integration):**
  - Viết và chạy pass `roadmaps.utils.spec.ts`, `roadmaps.service.spec.ts`, `roadmaps.integration.spec.ts` (Jest + Supertest, chạy hoàn toàn offline bằng mock `PrismaService`).

### 7.3 Task FRONTEND (`apps/web/src/`)
- **Task FE-1 — Feature Layer (`features/roadmaps/`):**
  - Cài đặt `roadmaps.keys.ts`, `roadmaps.api.ts`, `roadmaps.schemas.ts`, `roadmaps.utils.ts`, `roadmaps.hooks.ts` (`useRoadmaps`, `usePinnedRoadmaps`, `useRoadmapDetail`, `useRoadmapFilters`, `useTogglePinRoadmap`) và barrel `index.ts`.
  - Đảm bảo `useTogglePinRoadmap` invalidate toàn bộ `roadmapsKeys.all` và thông báo Toast rõ ràng.
- **Task FE-2 — Bộ Component dùng chung & Widget cho Dashboard (`components/roadmaps/`):**
  - Xây dựng `RoadmapProgressBar`, `PinRoadmapButton`, `RoadmapCard`, `PinnedRoadmapsWidget` (đủ props cho cả `/roadmaps` và `/home`), `RoadmapFilterBar` (debounce 300ms), `RoadmapPagination`, `RoadmapSkeletons`.
  - Đảm bảo phong cách vở ghi chép (Notebook theme), hiển thị rõ trên Light/Dark mode, responsive desktop & mobile, tuyệt đối không chứa nhãn VIP/PRO hay biểu tượng khóa.
- **Task FE-3 — Trang danh sách lộ trình `/roadmaps` (ROADMAPS-01, ROADMAPS-02, ROADMAPS-05, ROADMAPS-06):**
  - Xây dựng `apps/web/src/app/(dashboard)/roadmaps/page.tsx`: kết nối khu vực "Lộ trình đã ghim", thanh lọc tìm kiếm, lưới thẻ lộ trình, phân trang, Skeleton, trạng thái rỗng ("Xóa bộ lọc" khi lọc không ra kết quả) và trạng thái lỗi ("Thử lại").
- **Task FE-4 — Trang chi tiết lộ trình `/roadmap/[slug]` (ROADMAPS-03, ROADMAPS-04, ROADMAPS-05, ROADMAPS-07, ROADMAPS-08):**
  - Xây dựng `RoadmapDetailHeader`, `RoadmapDeckCard` và ghép vào `apps/web/src/app/(dashboard)/roadmap/[slug]/page.tsx`.
  - Đảm bảo toàn bộ Deck mở khóa 100%, hiển thị đúng thứ tự `sortOrder`, nút **Ôn tập SRS** kèm huy hiệu `dueCount`, nút **Luyện tập lộ trình**, nút **Xem từ vựng** (`/decks/<deckId>`), nút **Luyện tập** (`/practice?deckId=...&roadmapId=...`), vô hiệu hóa hợp lý khi lộ trình/deck có `0` từ và trạng thái `404` kèm nút quay lại `/roadmaps`.
- **Task FE-5 — Kiểm thử tự động Frontend (Vitest + RTL):**
  - Viết và chạy pass `roadmaps.utils.test.ts`, `roadmaps-page.test.tsx`, `roadmap-detail-page.test.tsx`, `pinned-roadmaps-widget.test.tsx` (chạy offline hoàn toàn).

---

## 8. Cách test

### 8.1 Lệnh kiểm tra tự động (Windows PowerShell, tại thư mục `website/`)

```powershell
# Kiểm tra kiểu TypeScript và lint toàn dự án
pnpm typecheck
pnpm lint

# Chạy bộ test Backend cho module ROADMAPS (Jest + Supertest, offline)
pnpm --filter @vocab/api test -- roadmaps

# Chạy bộ test Frontend cho module ROADMAPS (Vitest + RTL, offline)
pnpm --filter @vocab/web test -- roadmaps

# Kiểm tra build production toàn monorepo
pnpm build
```

### 8.2 Ma trận kịch bản kiểm thử bắt buộc (đối chiếu AC ROADMAPS-01 → ROADMAPS-08)

| Nhóm kiểm thử | Ca kiểm thử trọng tâm | Kết quả kỳ vọng |
| :--- | :--- | :--- |
| **ROADMAPS-01 (Danh sách & Bản nháp)** | Gọi `GET /roadmaps` có cả `is_published=true` và `false`; gọi không có token; render trạng thái loading/rỗng/lỗi trên `/roadmaps` | Chỉ trả lộ trình `is_published=true` và `meta.total` khớp; không có token trả `401`; UI có Skeleton, Empty state, Error + "Thử lại", không có nhãn VIP/khóa |
| **ROADMAPS-02 (Lọc, Tìm kiếm, Phân trang)** | Lọc kết hợp `category` + `level`; tìm kiếm tiếng Việt/Anh không phân biệt hoa thường (`"ielts"`, `"môi trường"`); `search="   "` (khoảng trắng); `search` chứa `%`/`_`; `limit=51` hoặc `pinnedOnly=abc`; phân trang nhiều trang & bấm "Xóa bộ lọc" | Khớp đồng thời các điều kiện; chuỗi trắng bị bỏ qua; ký tự đặc biệt LIKE không gây lỗi; tham số sai trả `400 VALIDATION_ERROR`; UI đổi trang và xóa bộ lọc khôi phục danh sách |
| **ROADMAPS-03 (Chi tiết & Mở 100%)** | Gọi `GET /roadmaps/:slug` với nhiều Deck khác `sort_order`; người dùng có `0%` ở Deck 1; `slug` không tồn tại hoặc `is_published=false` | Trả `200`, `decks` sắp theo `sortOrder ASC, id ASC`; mọi Deck mở tương tác 100% không có ổ khóa/paywall; slug không hợp lệ/bản nháp trả `404` + UI "Không tìm thấy lộ trình" có nút về `/roadmaps` |
| **ROADMAPS-04 (Tiến độ & Cô lập User)** | Deck có hỗn hợp `MASTERED`, `is_manual_mastered=true`, `LEARNING`, `UNLEARNED` và từ chưa có progress; Deck/Roadmap có `0` từ; User A học 50% còn User B chưa học | Đếm đúng `masteredWords`, `learningWords`, `unlearnedWords`, `progressPct = Math.round(...)`; khi `0` từ trả `0` không `NaN%`; User B nhận `0%` hoàn toàn độc lập với User A |
| **ROADMAPS-05 (Ghim / Bỏ ghim)** | Gọi `POST /roadmaps/:id/pin` lần 1 (ghim) và lần 2 (bỏ ghim); ghim ID không tồn tại hoặc `is_published=false`; User A và B ghim độc lập cùng 1 lộ trình | Lần 1 trả `200 { isPinned: true, pinnedAt }`; lần 2 trả `200 { isPinned: false, pinnedAt: null }`; ID sai/nháp trả `404`; trạng thái A và B độc lập |
| **ROADMAPS-06 (Ưu tiên ghim & Widget)** | Gọi `GET /roadmaps?pinnedOnly=true` khi user ghim nhiều lộ trình ở các thời điểm khác nhau (gồm 1 lộ trình sau đó bị unpublish); render `PinnedRoadmapsWidget` khi có ghim và khi rỗng | Chỉ trả lộ trình đã ghim còn `is_published=true`, sắp theo `pinnedAt DESC`; UI hiện khu vực "Lộ trình đã ghim" trên đầu `/roadmaps`; widget rỗng hiện gợi ý dẫn tới `/roadmaps` |
| **ROADMAPS-07 (Ôn tập SRS toàn lộ trình)** | Có `N` từ thỏa `next_review_at <= NOW()` (user hiện tại); trường hợp `dueCount = 0` nhưng `totalWords > 0`; trường hợp `totalWords = 0` | `dueCount = N`; huy hiệu `N từ đến hạn` hiển thị đúng; bấm "Ôn tập SRS" trỏ `/practice?roadmapId=<id>&mode=srs`, "Luyện tập lộ trình" trỏ `/practice?roadmapId=<id>`; khi `totalWords = 0` cả 2 nút bị disable kèm chú thích |
| **ROADMAPS-08 (Hành động từng Deck)** | Deck có `totalWords > 0` và Deck có `totalWords = 0` trên `/roadmap/[slug]` | "Xem từ vựng" luôn trỏ `/decks/<deckId>`; "Luyện tập" trỏ `/practice?deckId=<deckId>&roadmapId=<id>` khi `totalWords > 0` và bị disable kèm chú thích khi `totalWords = 0` |

### 8.3 Smoke test tích hợp thực tế (tùy chọn khi đã chạy `pnpm db:seed`)
- Khởi chạy tạm Backend/Frontend trên cổng ngẫu nhiên còn trống (VD: API `4125`, Web `3125`), đăng nhập bằng tài khoản seed mẫu, mở `/roadmaps` kiểm tra 2 lộ trình mẫu (`ielts-academic-core`, `toeic-office-essential`), thử ghim/bỏ ghim, mở `/roadmap/ielts-academic-core` kiểm tra 2 Deck mở 100%, và **tắt toàn bộ tiến trình server ngay sau khi xác minh**.

---

## 9. Rủi ro và giả định

### 9.1 Rủi ro & Biện pháp giảm thiểu

| Rủi ro | Mức độ | Biện pháp giảm thiểu trong thiết kế |
| :--- | :--- | :--- |
| **Lỗi serialize `BigInt` / `Decimal` từ `Prisma.$queryRaw` trên MySQL** (`COUNT`/`SUM` trả về `BigInt` hoặc chuỗi `Decimal`) | Cao | Chuẩn hóa ép kiểu `Number(row.totalWords ?? 0)` ngay trong lớp ánh xạ kết quả truy vấn và phủ test đơn vị với dữ liệu kiểu `BigInt`/`string`. |
| **Lỗi `ValidationPipe` ép chuỗi `'false'` thành `true` cho `pinnedOnly`** khi `enableImplicitConversion: true` | Cao | Dùng custom `@Transform` tường minh trên `QueryRoadmapsDto` chỉ nhận `'true'`/`'false'`/`boolean`, từ chối mọi giá trị khác bằng `400 VALIDATION_ERROR`. |
| **Lỗi cú pháp SQL `WHERE id IN ()` khi danh sách rỗng** (0 roadmap hoặc 0 deck) | Trung bình | Kiểm tra sớm `if (ids.length === 0) return new Map();` trước mọi truy vấn tổng hợp theo lô. |
| **Truy vấn N+1 gây chậm khi số lộ trình/deck tăng** | Trung bình | Cố định tối đa 3 truy vấn cho `GET /roadmaps` (count + page + 1 batch `GROUP BY`) và 3 truy vấn cho `GET /roadmaps/:slug` (roadmap + decks + 1 batch `GROUP BY`), tận dụng các index có sẵn từ `SETUP`. |
| **Ký tự đặc biệt SQL `LIKE` (`%`, `_`, `\`) trong ô tìm kiếm `search`** | Thấp | Thoát các ký tự `%`, `_`, `\` qua `escapeSqlLikePattern()` kết hợp truy vấn tham số hóa `Prisma.sql`, chống cả SQL injection lẫn kết quả sai. |
| **Race condition khi người dùng bấm đúp nút Ghim rất nhanh** | Thấp | Thực thi trong `prisma.$transaction`, bắt mã lỗi Prisma `P2002` khi chèn trùng và trả kết quả nhất quán, đồng thời vô hiệu hóa nút khi `mutation.isPending` trên UI. |

### 9.2 Giả định

1. **Bổ sung endpoint phụ `GET /api/v1/roadmaps/meta/filters`:** Bên cạnh 3 endpoint chính đã nêu trong `docs/04-api-design.md` và `.ai-team/stories/ROADMAPS.md` (`GET /roadmaps`, `GET /roadmaps/:slug`, `POST /roadmaps/:id/pin`), bổ sung `GET /api/v1/roadmaps/meta/filters` (2 phân đoạn đường dẫn để không bao giờ trùng `:slug`) giúp bộ lọc `category` và `level` trên `/roadmaps` tự động cập nhật ngay khi `ADMIN` tạo lộ trình thuộc danh mục/trình độ mới.
2. **Mở rộng `RoadmapListItem` kèm `learningWords` và `unlearnedWords`:** Ngoài các trường tối thiểu ở ROADMAPS-01 (`deckCount`, `totalWords`, `masteredWords`, `progressPct`, `dueCount`), trả kèm luôn `learningWords` và `unlearnedWords` từ cùng 1 truy vấn lô để đồng bộ hoàn toàn với ROADMAPS-04 mà không tăng chi phí truy vấn.
3. **Tính `dueCount` bao gồm cả từ `Lv5` đến hạn ôn:** Bất kỳ từ nào trong lộ trình đã có bản ghi `user_word_progress` của user hiện tại với `next_review_at IS NOT NULL AND next_review_at <= NOW()` đều được tính vào `dueCount` (khớp đúng công thức SRS và ROADMAPS-07 AC1).
4. **Hợp đồng điều hướng sang module khác qua Query Params:** Các nút hành động trên `/roadmap/[slug]` và `PinnedRoadmapsWidget` điều hướng cố định theo quy ước: `/decks/<deckId>`, `/practice?roadmapId=<id>&mode=srs`, `/practice?roadmapId=<id>`, và `/practice?deckId=<deckId>&roadmapId=<id>`. Nhờ đó `ROADMAPS` phát triển và kiểm thử hoàn toàn độc lập với `VOCAB` và `SRS_PRACTICE`.
5. **Tương thích `api-client.ts` với response có phân trang (`meta`):** Giả định `api-client.ts` của `SETUP` cung cấp phương thức đọc đủ `{ data, meta }` cho các API phân trang; trong trường hợp chỉ có hàm bóc `data`, Frontend Developer chỉ cần bổ sung tối đa 1 helper nhỏ tại `api-client.ts` mà không thay đổi chữ ký hàm cũ của các module khác.
6. **Không yêu cầu sửa `schema.prisma` hay dữ liệu seed:** Dựa vào 16 bảng và 2 lộ trình mẫu (`ielts-academic-core`, `toeic-office-essential`) đã được đặc tả trong `.ai-team/design/SETUP.md`.

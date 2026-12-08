# User Stories — Module ADMIN (Quản trị nội dung & Sao lưu dữ liệu)

## 1. Tóm tắt phạm vi module

Module **ADMIN** cung cấp không gian tự quản trị học liệu và sao lưu/khôi phục dữ liệu học tập cho chủ sở hữu hệ thống trong **Personal Vocabulary App** (không chứa tính năng thương mại hóa, quản lý gói VIP/PRO hay thanh toán):

- **Phân quyền & Giao diện Quản trị (`/admin`):** Xây dựng trang `/admin` theo phong cách vở ghi chép (Light/Dark mode) gồm 3 phân khu độc lập: **Lộ trình & Bộ từ chuẩn (`RoadmapCms`)**, **Vật phẩm Cửa hàng (`StoreCms`)** và **Sao lưu & Khôi phục (`BackupPanel`)**. Toàn bộ API quản trị nội dung được bảo vệ bởi `JwtAuthGuard` + `AdminGuard` (`role = ADMIN`); riêng API sao lưu/khôi phục cá nhân (`GET /api/v1/admin/export`, `POST /api/v1/admin/import`) áp dụng `JwtAuthGuard` và cô lập dữ liệu theo chính tài khoản đang đăng nhập.
- **CMS Lộ trình & Bộ từ chuẩn (`/api/v1/admin/roadmaps/*`):** Tạo, xem (gồm cả bản nháp lẫn đã xuất bản), cập nhật, bật/tắt trạng thái xuất bản (`is_published`), xóa lộ trình; quản lý bộ từ chuẩn (`is_system = true`), sắp xếp thứ tự (`sort_order`) và import hàng loạt bộ từ + danh sách từ vựng (JSON/CSV) vào lộ trình — toàn bộ bộ từ đều mở khóa 100%.
- **CMS Vật phẩm Cửa hàng (`/api/v1/admin/store/items/*`):** Xem toàn bộ vật phẩm (đang mở bán và đang ẩn), tạo mới kèm tải ảnh cục bộ (`avatars/` hoặc `wallpapers/`) hoặc nhập URL ảnh hợp lệ, cập nhật giá xu/thông tin, bật/tắt `is_active` và xóa an toàn khi chưa có người sở hữu.
- **Sao lưu & Khôi phục dữ liệu (`/api/v1/admin/export`, `/api/v1/admin/import`):** Export toàn bộ thư mục, bộ từ cá nhân, từ vựng và tiến độ học SRS ra file **JSON** hoặc **CSV (UTF-8 có BOM)**; Import khôi phục từ JSON hoặc CSV trong giao dịch MySQL an toàn kèm báo cáo kết quả chi tiết.
- **Tích hợp kiểu dữ liệu & lớp giao tiếp:** Định nghĩa hợp đồng dùng chung tại `packages/shared/src/modules/admin.types.ts`, API client/hooks/Zod schema tại `features/admin/` và các component quản trị tại `components/admin/`.

---

## 2. Danh sách User Stories & Acceptance Criteria

### ADMIN-01: Phân quyền truy cập khu vực Quản trị & Bảo vệ API CMS
**User Story:** Là chủ sở hữu hệ thống (`ADMIN`), tôi muốn các chức năng quản trị nội dung chỉ mở cho tài khoản có quyền `ADMIN`, để ngăn tài khoản thường (`USER`) chỉnh sửa lộ trình chuẩn hoặc vật phẩm cửa hàng ngoài ý muốn.

**Acceptance Criteria:**
- **AC1 (Chủ sở hữu `ADMIN` truy cập đầy đủ `/admin`):**
  - **Given** người dùng đã đăng nhập với tài khoản có `role = ADMIN`.
  - **When** người dùng mở trang `/admin`.
  - **Then** giao diện hiển thị đầy đủ 3 tab chức năng: **Lộ trình & Bộ từ chuẩn**, **Vật phẩm Cửa hàng** và **Sao lưu & Khôi phục**, đồng thời tải dữ liệu CMS thành công (`200`).
- **AC2 (Chặn tài khoản `USER` gọi API CMS ở Backend):**
  - **Given** người dùng đã đăng nhập với tài khoản có `role = USER`.
  - **When** gửi request tới bất kỳ endpoint CMS nào (`/api/v1/admin/roadmaps*`, `/api/v1/admin/store/items*`).
  - **Then** `AdminGuard` từ chối với `403 Forbidden` theo chuẩn `{ success: false, error: { code, message } }` và không làm thay đổi dữ liệu.
- **AC3 (Hiển thị phù hợp trên `/admin` cho tài khoản `USER`):**
  - **Given** người dùng có `role = USER` truy cập trực tiếp đường dẫn `/admin`.
  - **When** trang `/admin` được render.
  - **Then** giao diện ẩn hoặc khóa 2 tab CMS kèm thông báo rõ ràng "Chỉ quản trị viên mới có quyền quản lý lộ trình và cửa hàng", nhưng vẫn cho phép sử dụng tab **Sao lưu & Khôi phục** cho dữ liệu cá nhân của chính mình.
- **AC4 (Chặn request chưa xác thực):**
  - **Given** request không có Access Token hợp lệ.
  - **When** gọi bất kỳ endpoint nào thuộc `/api/v1/admin/*`.
  - **Then** `JwtAuthGuard` trả về `401 Unauthorized`.

---

### ADMIN-02: Xem danh sách & Tạo mới lộ trình học (`roadmaps`)
**User Story:** Là quản trị viên cá nhân (`ADMIN`), tôi muốn xem toàn bộ lộ trình học (kể cả bản nháp chưa xuất bản) và tạo mới một lộ trình với đầy đủ thông tin phân loại, để chủ động xây dựng các lộ trình ôn thi của riêng mình.

**Acceptance Criteria:**
- **AC1 (Tải danh sách lộ trình quản trị):**
  - **Given** người dùng `ADMIN` đang ở tab **Lộ trình & Bộ từ chuẩn** trên `/admin`, và bảng `roadmaps` có cả lộ trình `is_published = true` lẫn `is_published = false`.
  - **When** Frontend gọi `GET /api/v1/admin/roadmaps` (hỗ trợ lọc tùy chọn `search`, `category`, `isPublished`, `page`, `limit`).
  - **Then** API trả về `200` gồm cả lộ trình đã xuất bản và bản nháp, kèm `deckCount`, `totalWords`, `isPublished`, `createdAt`, `updatedAt`; bảng hiển thị rõ trạng thái "Đã xuất bản" / "Bản nháp".
- **AC2 (Tạo mới lộ trình thành công):**
  - **Given** quản trị viên bấm "Tạo lộ trình mới" và nhập hợp lệ `title` (VD: `"IELTS Academic Band 7.5"`), `slug` (tự sinh chuẩn kebab-case từ `title` nếu bỏ trống), `description`, `category`, `level`, `coverImage` (tùy chọn) và `isPublished`.
  - **When** gửi `POST /api/v1/admin/roadmaps`.
  - **Then** Backend tạo bản ghi mới trong `roadmaps`, trả về `201 Created` với đầy đủ thông tin lộ trình; danh sách CMS được làm mới ngay lập tức và nếu `isPublished = true` thì lộ trình xuất hiện trên `/roadmaps`.
- **AC3 (Từ chối trùng `slug` hoặc dữ liệu không hợp lệ):**
  - **Given** `slug` đã tồn tại trong `roadmaps`, hoặc `title` rỗng / `slug` sai định dạng (chứa ký tự đặc biệt/khoảng trắng).
  - **When** gửi `POST /api/v1/admin/roadmaps`.
  - **Then** API trả về `409 Conflict` (nếu trùng `slug`) hoặc `400 Bad Request` (nếu sai validate) và không tạo bản ghi rác.

---

### ADMIN-03: Cập nhật, bật/tắt xuất bản và xóa lộ trình học
**User Story:** Là quản trị viên cá nhân (`ADMIN`), tôi muốn chỉnh sửa thông tin lộ trình, chuyển đổi giữa trạng thái Nháp và Đã xuất bản, hoặc xóa lộ trình không còn dùng, để luôn giữ kho lộ trình gọn gàng và chính xác.

**Acceptance Criteria:**
- **AC1 (Cập nhật thông tin & bật/tắt `is_published`):**
  - **Given** tồn tại lộ trình có `id` hợp lệ.
  - **When** quản trị viên sửa thông tin (như `title`, `slug`, `description`, `category`, `level`, `coverImage`) hoặc bấm công tắc bật/tắt `isPublished` (`PATCH /api/v1/admin/roadmaps/:id`).
  - **Then** Backend cập nhật bản ghi tương ứng và trả về `200`; khi chuyển `isPublished = false`, lộ trình lập tức không còn xuất hiện ở `GET /api/v1/roadmaps` dành cho người học.
- **AC2 (Kiểm tra trùng `slug` khi sửa):**
  - **Given** quản trị viên đổi `slug` của lộ trình A sang `slug` đang thuộc về lộ trình B.
  - **When** gửi `PATCH /api/v1/admin/roadmaps/:id`.
  - **Then** API từ chối với `409 Conflict` và giữ nguyên dữ liệu của lộ trình A.
- **AC3 (Xóa lộ trình có hộp thoại xác nhận):**
  - **Given** quản trị viên bấm "Xóa" trên một lộ trình và xác nhận trong hộp thoại cảnh báo (hiển thị rõ số bộ từ chuẩn và số từ sẽ bị ảnh hưởng).
  - **When** Frontend gọi `DELETE /api/v1/admin/roadmaps/:id`.
  - **Then** Backend thực thi trong transaction xóa lộ trình, xóa các ghim liên quan trong `user_pinned_roadmaps` và dọn sạch các bộ từ chuẩn (`is_system = true`) gắn với lộ trình đó (hoặc gỡ `roadmap_id = NULL` nếu là deck cá nhân), trả về `200` và cập nhật danh sách UI.
- **AC4 (Xử lý lộ trình không tồn tại):**
  - **Given** `id` không tồn tại trong bảng `roadmaps`.
  - **When** gọi `PATCH` hoặc `DELETE /api/v1/admin/roadmaps/:id`.
  - **Then** API trả về `404 Not Found`.

---

### ADMIN-04: Quản lý bộ từ chuẩn (System Decks) & sắp xếp thứ tự trong lộ trình
**User Story:** Là quản trị viên cá nhân (`ADMIN`), tôi muốn thêm, sửa, xóa và sắp xếp lại thứ tự các bộ từ chuẩn bên trong một lộ trình, để người học đi theo đúng trình tự bài học và toàn bộ bộ từ đều mở khóa 100%.

**Acceptance Criteria:**
- **AC1 (Xem và tạo bộ từ chuẩn trong lộ trình):**
  - **Given** quản trị viên mở chi tiết một lộ trình trên `RoadmapCms` (`GET /api/v1/admin/roadmaps/:id`).
  - **When** quản trị viên bấm "Thêm bộ từ chuẩn", nhập `title`, `description`, `coverImage` (tùy chọn), `sortOrder` (mặc định nối cuối) và gửi `POST /api/v1/admin/roadmaps/:id/decks`.
  - **Then** Backend tạo bản ghi trong `decks` với `roadmap_id = id`, `is_system = true`, `user_id = currentAdminId`, `folder_id = null`, trả về `201 Created`; bộ từ mới hiển thị ngay trong danh sách và luôn mở khóa 100% ở `/roadmap/[slug]`.
- **AC2 (Sửa và xóa bộ từ chuẩn trong lộ trình):**
  - **Given** lộ trình có bộ từ chuẩn `deckId` với `is_system = true`.
  - **When** quản trị viên sửa thông tin (`PATCH /api/v1/admin/roadmaps/:id/decks/:deckId`) hoặc xác nhận xóa (`DELETE /api/v1/admin/roadmaps/:id/decks/:deckId`).
  - **Then** Backend cập nhật hoặc xóa bộ từ (cùng các từ con theo cascade) và trả về `200`, đồng thời cập nhật lại `deckCount` và `totalWords` của lộ trình.
- **AC3 (Sắp xếp lại thứ tự `sort_order` các bộ từ):**
  - **Given** lộ trình có từ 2 bộ từ chuẩn trở lên.
  - **When** quản trị viên thay đổi thứ tự (nút Lên/Xuống hoặc kéo thả) và lưu (`PATCH /api/v1/admin/roadmaps/:id/decks/reorder` với danh sách `deckIds` theo thứ tự mới).
  - **Then** Backend cập nhật đồng bộ `sort_order` (`0, 1, 2, ...`) trong một transaction, trả về `200`, và trang `/roadmap/[slug]` hiển thị các Deck theo đúng thứ tự mới.

---

### ADMIN-05: Import hàng loạt bộ từ chuẩn & từ vựng vào lộ trình (JSON / CSV)
**User Story:** Là quản trị viên cá nhân (`ADMIN`), tôi muốn import nhanh một hoặc nhiều bộ từ chuẩn kèm hàng trăm từ vựng từ file JSON hoặc CSV vào lộ trình, để xây dựng học liệu IELTS/TOEIC/THPT nhanh chóng mà không phải nhập tay từng từ.

**Acceptance Criteria:**
- **AC1 (Import từ JSON cấu trúc nhiều bộ từ & từ vựng):**
  - **Given** quản trị viên chọn một lộ trình trên `RoadmapCms` và tải lên file JSON (hoặc dán JSON) chứa mảng `decks` (mỗi deck gồm `title`, `description`, `sortOrder?`, `words: [{ term, ipa?, partOfSpeech?, meaning, exampleEn?, exampleVi?, note? }]`).
  - **When** xem trước số lượng deck/từ hợp lệ và bấm "Xác nhận Import" (`POST /api/v1/admin/roadmaps/:id/import`).
  - **Then** Backend thực thi trong transaction: tạo các `decks` mới với `is_system = true`, `roadmap_id = id`, chèn toàn bộ `words` tương ứng (bảo toàn đầy đủ tiếng Việt UTF-8 và ký tự IPA), và trả về `201` kèm thống kê `{ decksCreated, wordsCreated, wordsSkipped, warnings }`.
- **AC2 (Import từ CSV UTF-8 vào lộ trình):**
  - **Given** quản trị viên tải lên file `.csv` UTF-8 có các cột `deck_title, term, ipa, part_of_speech, meaning, example_en, example_vi, note`.
  - **When** gửi `POST /api/v1/admin/roadmaps/:id/import`.
  - **Then** Backend tự động gom các dòng theo `deck_title` (tái sử dụng bộ từ chuẩn trùng tên trong lộ trình nếu đã có hoặc tạo mới với `is_system = true`), chèn các từ hợp lệ (có đủ `term` và `meaning`), bỏ qua các dòng trùng `term` trong cùng bộ từ (nếu bật chống trùng) và trả về báo cáo chi tiết số dòng thành công/bỏ qua.
- **AC3 (Xử lý dữ liệu lỗi hoặc vượt giới hạn an toàn):**
  - **Given** file JSON sai cú pháp, thiếu cột bắt buộc (`term` hoặc `meaning`), hoặc kích thước file vượt quá giới hạn cho phép.
  - **When** gửi `POST /api/v1/admin/roadmaps/:id/import`.
  - **Then** API trả về `400 Bad Request` kèm danh sách dòng/vị trí lỗi cụ thể, rollback toàn bộ transaction và không ghi dữ liệu dở dang vào DB.

---

### ADMIN-06: Xem danh sách & Thêm mới vật phẩm Cửa hàng (`store_items`)
**User Story:** Là quản trị viên cá nhân (`ADMIN`), tôi muốn xem danh sách tất cả vật phẩm trong Cửa hàng và thêm mới Avatar, Hình nền hoặc Vật phẩm đặc biệt kèm ảnh minh họa và giá xu, để tự làm phong phú phần thưởng tạo động lực học tập.

**Acceptance Criteria:**
- **AC1 (Xem toàn bộ danh sách vật phẩm quản trị):**
  - **Given** quản trị viên mở tab **Vật phẩm Cửa hàng** (`StoreCms`) trên `/admin`.
  - **When** Frontend gọi `GET /api/v1/admin/store/items` (hỗ trợ lọc `type`: `AVATAR` | `WALLPAPER` | `SPECIAL`, `isActive`, `search`).
  - **Then** API trả về `200` gồm cả vật phẩm đang bật (`is_active = true`) và đang ẩn (`is_active = false`), kèm `id`, `type`, `name`, `description`, `imageUrl`, `priceCoins`, `isActive`, `ownerCount` và `createdAt`.
- **AC2 (Thêm vật phẩm mới kèm tải lên ảnh cục bộ hoặc URL):**
  - **Given** quản trị viên mở form "Thêm vật phẩm mới", nhập `type` (`AVATAR`, `WALLPAPER`, hoặc `SPECIAL`), `name`, `description`, `priceCoins` (số nguyên `>= 0`), `isActive` (mặc định `true`), và tải lên tệp ảnh (`JPG`/`PNG`/`WEBP`) hoặc nhập `imageUrl` hợp lệ.
  - **When** bấm Lưu (`POST /api/v1/admin/store/items`).
  - **Then** nếu có tải tệp ảnh, Backend lưu tệp với tên an toàn vào `website/uploads/avatars/` (cho `AVATAR`) hoặc `website/uploads/wallpapers/` (cho `WALLPAPER`/`SPECIAL`), tạo bản ghi trong `store_items` với `image_url = '/uploads/...'`, trả về `201 Created`; vật phẩm mới hiển thị ngay trên `StoreCms` và xuất hiện ở `/store` nếu `isActive = true`.
- **AC3 (Validate thông tin vật phẩm & tệp ảnh):**
  - **Given** `name` rỗng, `type` không thuộc `{AVATAR, WALLPAPER, SPECIAL}`, `priceCoins < 0` hoặc không phải số nguyên, thiếu cả ảnh tải lên lẫn `imageUrl`, hoặc tệp ảnh sai định dạng / quá dung lượng cho phép.
  - **When** gửi `POST /api/v1/admin/store/items`.
  - **Then** API trả về `400 Bad Request` kèm lỗi cụ thể và không lưu tệp rác lên ổ đĩa.

---

### ADMIN-07: Cập nhật, ẩn/hiện và xóa vật phẩm Cửa hàng
**User Story:** Là quản trị viên cá nhân (`ADMIN`), tôi muốn chỉnh sửa thông tin vật phẩm, ẩn tạm khỏi Cửa hàng hoặc xóa vật phẩm chưa có ai mua, để dễ dàng điều chỉnh kho phần thưởng mà không làm hỏng các vật phẩm người dùng đã sở hữu.

**Acceptance Criteria:**
- **AC1 (Cập nhật thông tin & thay ảnh vật phẩm):**
  - **Given** vật phẩm `id` tồn tại trong `store_items`.
  - **When** quản trị viên cập nhật `name`, `description`, `priceCoins`, `type`, thay ảnh mới hoặc bật/tắt `isActive` (`PATCH /api/v1/admin/store/items/:id`).
  - **Then** Backend cập nhật bản ghi trong `store_items`, trả về `200`; khi `isActive = false`, vật phẩm ngừng hiển thị để mua mới ở `/store` nhưng người dùng đã mua trong `user_store_items` vẫn giữ nguyên quyền sở hữu và sử dụng.
- **AC2 (Xóa vật phẩm chưa có người sở hữu):**
  - **Given** vật phẩm `id` chưa có bản ghi nào tham chiếu trong `user_store_items`.
  - **When** quản trị viên xác nhận xóa (`DELETE /api/v1/admin/store/items/:id`).
  - **Then** Backend xóa bản ghi khỏi `store_items`, trả về `200` và xóa khỏi danh sách trên `StoreCms`.
- **AC3 (Bảo vệ toàn vẹn khi xóa vật phẩm đã được người dùng sở hữu):**
  - **Given** vật phẩm `id` đã có ít nhất 1 bản ghi trong `user_store_items`.
  - **When** quản trị viên gửi `DELETE /api/v1/admin/store/items/:id`.
  - **Then** API từ chối xóa cứng với `409 Conflict` kèm thông báo hướng dẫn chuyển sang trạng thái **Ẩn (`isActive = false`)** để không làm mất vật phẩm đã mua của người học.

---

### ADMIN-08: Export sao lưu toàn bộ dữ liệu từ vựng & tiến độ cá nhân ra JSON
**User Story:** Là người học cá nhân, tôi muốn xuất toàn bộ thư mục, bộ từ cá nhân, từ vựng và tiến độ học SRS của mình ra một file JSON chuẩn, để lưu dự phòng trên máy hoặc chuyển sang máy/VPS khác bất cứ lúc nào.

**Acceptance Criteria:**
- **AC1 (Tải file sao lưu JSON đầy đủ):**
  - **Given** người dùng đã đăng nhập (`USER` hoặc `ADMIN`) và mở tab **Sao lưu & Khôi phục** (`BackupPanel`) trên `/admin`.
  - **When** người dùng bấm "Xuất sao lưu JSON" (`GET /api/v1/admin/export?format=json`).
  - **Then** API trả về `200` với `Content-Type: application/json; charset=utf-8` và header `Content-Disposition: attachment; filename="vocab-backup-YYYYMMDD-HHmmss.json"`; nội dung JSON chứa `schemaVersion`, `exportedAt`, `user: { email, displayName }`, danh sách `folders`, `decks` (toàn bộ bộ từ cá nhân thuộc `userId` hiện tại), `words` (đủ `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`, `audioUrl`, `imageUrl`, `note`, `sortOrder`), `wordProgress` (từ `user_word_progress` gồm `srsLevel`, `masteryStatus`, `isManualMastered`, `correctCount`, `wrongCount`, `lastReviewedAt`, `nextReviewAt`) và `pinnedRoadmapSlugs`.
- **AC2 (Cô lập dữ liệu & Bảo mật trong bản xuất):**
  - **Given** cơ sở dữ liệu có dữ liệu của nhiều tài khoản khác nhau và bảng `users` chứa `password_hash`.
  - **When** người dùng A gọi `GET /api/v1/admin/export?format=json`.
  - **Then** file xuất chỉ chứa dữ liệu thuộc về người dùng A (không lẫn thư mục/bộ từ/tiến độ của người dùng B) và tuyệt đối **không** chứa `password_hash`, `refresh_tokens`, `otp_codes` hay bất kỳ khóa bí mật nào.
- **AC3 (Xử lý an toàn khi tài khoản chưa có từ nào):**
  - **Given** người dùng mới chưa tạo thư mục hay từ vựng nào.
  - **When** gọi `GET /api/v1/admin/export?format=json`.
  - **Then** API vẫn trả về `200` với cấu trúc JSON hợp lệ chứa các mảng rỗng `[]` thay vì báo lỗi.

---

### ADMIN-09: Export danh sách từ vựng & tiến độ cá nhân ra CSV (UTF-8)
**User Story:** Là người học cá nhân, tôi muốn xuất toàn bộ từ vựng và trạng thái ôn tập cá nhân ra file CSV mở đẹp trên Excel/Google Sheets, để dễ dàng in ấn, rà soát hoặc chỉnh sửa hàng loạt trên bảng tính.

**Acceptance Criteria:**
- **AC1 (Xuất file CSV đúng chuẩn UTF-8 tiếng Việt trên Windows):**
  - **Given** người dùng đã đăng nhập và có các từ vựng chứa tiếng Việt có dấu, phiên âm IPA và dấu phẩy/xuống dòng trong ví dụ.
  - **When** người dùng bấm "Xuất CSV" (`GET /api/v1/admin/export?format=csv`).
  - **Then** API trả về `200` với `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="vocab-export-YYYYMMDD-HHmmss.csv"`, bắt đầu bằng ký tự UTF-8 BOM (`\uFEFF`) để Excel trên Windows không lỗi font tiếng Việt, dòng tiêu đề gồm đủ: `folder_name,deck_title,term,ipa,part_of_speech,meaning,example_en,example_vi,note,srs_level,mastery_status,is_manual_mastered`.
- **AC2 (Escape đúng chuẩn RFC 4180 & chống CSV Formula Injection):**
  - **Given** một từ vựng có nội dung chứa dấu phẩy (`,`), ngoặc kép (`"`), ký tự xuống dòng (`\n`), hoặc bắt đầu bằng ký tự công thức (`=`, `+`, `-`, `@`).
  - **When** gọi `GET /api/v1/admin/export?format=csv`.
  - **Then** mọi ô chứa ký tự đặc biệt đều được bọc ngoặc kép và escape ngoặc kép kép (`""`) đúng chuẩn RFC 4180; các ô mở đầu bằng `=`, `+`, `-`, `@` (trừ số âm thuần nếu có) được vô hiệu hóa an toàn để không thực thi công thức khi mở bằng Excel.
- **AC3 (Từ chối tham số `format` không hợp lệ):**
  - **Given** client gọi `GET /api/v1/admin/export?format=xml`.
  - **When** request đi qua `ValidationPipe`.
  - **Then** API trả về `400 Bad Request` yêu cầu `format` chỉ thuộc `{json, csv}`.

---

### ADMIN-10: Import khôi phục dữ liệu từ file sao lưu JSON
**User Story:** Là người học cá nhân, tôi muốn nhập lại file sao lưu JSON đã xuất trước đó để khôi phục thư mục, bộ từ cá nhân, từ vựng và tiến độ SRS, để yên tâm không bao giờ mất công sức học tập khi cài lại máy hoặc chuyển server.

**Acceptance Criteria:**
- **AC1 (Khôi phục đầy đủ và bảo toàn cấu trúc quan hệ):**
  - **Given** người dùng đang ở `BackupPanel` trên `/admin`, chọn file JSON hợp lệ được xuất từ hệ thống (`schemaVersion` được hỗ trợ) và chọn chế độ xử lý trùng (`merge` — mặc định: giữ dữ liệu cũ và chỉ bổ sung mục chưa có, hoặc `overwrite_progress`: cập nhật lại tiến độ SRS cho từ trùng).
  - **When** người dùng bấm "Khôi phục dữ liệu" (`POST /api/v1/admin/import`).
  - **Then** Backend chạy toàn bộ quá trình trong một MySQL transaction cho chính `userId` hiện tại: tạo/ánh xạ lại `folders` theo tên, tạo/ánh xạ lại `decks` cá nhân (`is_system = false`), thêm các `words` mới, khôi phục `user_word_progress` hợp lệ (`srs_level` trong `0..5`, `mastery_status` hợp lệ) và trả về `200`/`201` kèm báo cáo `{ foldersCreated, decksCreated, wordsCreated, wordsSkipped, progressRestored }`.
- **AC2 (Chống tạo trùng lặp khi import lại cùng một file JSON):**
  - **Given** người dùng đã import thành công một file sao lưu JSON và bấm import lại chính file đó với chế độ `merge`.
  - **When** Backend xử lý `POST /api/v1/admin/import`.
  - **Then** hệ thống nhận diện thư mục trùng tên, bộ từ trùng `(folder_id, title)` và từ vựng trùng `term` (không phân biệt hoa/thường) trong cùng bộ từ để không nhân đôi dữ liệu; báo cáo hiển thị rõ số lượng `wordsSkipped`.
- **AC3 (Rollback hoàn toàn khi file JSON sai cấu trúc hoặc không hợp lệ):**
  - **Given** người dùng tải lên file JSON bị lỗi cú pháp, sai `schemaVersion`, thiếu trường bắt buộc, hoặc có giá trị `srsLevel` ngoài khoảng `0..5`.
  - **When** gửi `POST /api/v1/admin/import`.
  - **Then** API trả về `400 Bad Request` kèm thông báo lỗi rõ ràng, rollback toàn bộ transaction và giữ nguyên trạng thái dữ liệu hiện tại trong DB.

---

### ADMIN-11: Import danh sách từ vựng cá nhân từ file CSV
**User Story:** Là người học cá nhân, tôi muốn nhập nhanh danh sách từ vựng cá nhân từ file CSV (do hệ thống xuất ra hoặc tự soạn trên Excel/Google Sheets), để nhanh chóng đưa kho từ ngoài vào ứng dụng học tập.

**Acceptance Criteria:**
- **AC1 (Import thành công từ file CSV UTF-8 có hoặc không có BOM):**
  - **Given** người dùng chọn tệp `.csv` UTF-8 tại `BackupPanel` với các cột chuẩn (`folder_name`, `deck_title`, `term`, `ipa`, `part_of_speech`, `meaning`, `example_en`, `example_vi`, `note` và tùy chọn `srs_level`, `mastery_status`, `is_manual_mastered`).
  - **When** người dùng bấm "Nhập CSV" (`POST /api/v1/admin/import`).
  - **Then** Backend tự động tạo/ghép `folders` (nếu `folder_name` có giá trị) và `decks` cá nhân theo `deck_title` (nếu `deck_title` trống thì đưa vào bộ từ mặc định `"Imported Vocabulary"` hoặc bộ từ người dùng chọn), chèn các từ vựng hợp lệ, khôi phục tiến độ nếu có cột SRS hợp lệ, và trả về báo cáo chi tiết `{ foldersCreated, decksCreated, wordsCreated, wordsSkipped, rowErrors }`.
- **AC2 (Báo cáo chi tiết dòng lỗi mà không làm sập tiến trình):**
  - **Given** file CSV có đúng tiêu đề nhưng một vài dòng bị thiếu `term` hoặc thiếu `meaning`.
  - **When** gửi `POST /api/v1/admin/import`.
  - **Then** Backend validate rõ từng dòng: trả về `400 Bad Request` nếu file không có dòng hợp lệ nào hoặc thiếu cột tối thiểu (`term`, `meaning`); nếu có dòng hợp lệ lẫn dòng lỗi nhẹ, bỏ qua dòng lỗi, ghi nhận số dòng + lý do trong `rowErrors` để UI hiển thị rõ ràng cho người dùng.
- **AC3 (Giới hạn an toàn cho tệp CSV/JSON tải lên):**
  - **Given** người dùng tải lên tệp không đúng định dạng (`.exe`, `.pdf`) hoặc vượt quá dung lượng tối đa cho phép.
  - **When** chọn tệp trên UI hoặc gọi trực tiếp `POST /api/v1/admin/import`.
  - **Then** UI cảnh báo ngay trước khi gửi và API trả về `400 Bad Request` (hoặc `413 Payload Too Large`), không lưu tệp tạm thừa trên ổ đĩa.

---

## 3. Business Rules & Giới hạn

1. **Phân quyền & Bảo mật nghiêm ngặt:**
   - Các endpoint quản trị nội dung (`/api/v1/admin/roadmaps*`, `/api/v1/admin/store/items*`) bắt buộc đi qua đồng thời `JwtAuthGuard` và `AdminGuard` (`user.role === 'ADMIN'`); tài khoản `USER` nhận `403 Forbidden`.
   - Các endpoint sao lưu/khôi phục cá nhân (`GET /api/v1/admin/export`, `POST /api/v1/admin/import`) bắt buộc qua `JwtAuthGuard` và luôn gắn dữ liệu với `userId` lấy từ JWT (`@CurrentUser()`), không bao giờ cho phép truyền `userId` khác qua query/body để đọc hay ghi dữ liệu của tài khoản khác.
   - Mọi dữ liệu nhạy cảm (`password_hash`, `refresh_tokens`, `otp_codes`) tuyệt đối bị loại khỏi dữ liệu export.
2. **Quy tắc Lộ trình & Bộ từ chuẩn:**
   - `slug` lộ trình: chuẩn hóa lowercase kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), độ dài `2–120` ký tự, duy nhất toàn hệ thống (`UNIQUE`).
   - `title` lộ trình & bộ từ: `2–150` ký tự sau khi `trim()`. `category` và `level`: tối đa `50` ký tự.
   - Mọi bộ từ tạo/import qua CMS lộ trình luôn có `is_system = true` và `roadmap_id = <roadmapId>`. Không có bất kỳ trường khóa bài, gói VIP hay giới hạn số lượng từ/bộ từ nào.
   - Thứ tự Deck trong lộ trình (`sort_order`) là số nguyên `>= 0`; thao tác reorder cập nhật đồng loạt trong 1 transaction.
3. **Quy tắc Vật phẩm Cửa hàng:**
   - `type` bắt buộc thuộc enum `AVATAR | WALLPAPER | SPECIAL`.
   - `name`: `2–100` ký tự; `description`: tối đa `500` ký tự; `price_coins`: số nguyên `>= 0` và `<= 1_000_000`.
   - Ảnh tải lên cho vật phẩm: chỉ chấp nhận `image/jpeg`, `image/png`, `image/webp`; dung lượng tối đa **5 MB** (đáp ứng cả hình nền độ phân giải cao lẫn avatar); tên tệp sinh ngẫu nhiên an toàn (UUID + extension chuẩn, chống path traversal), lưu tại `website/uploads/avatars/` (nếu `AVATAR`) hoặc `website/uploads/wallpapers/` (nếu `WALLPAPER`/`SPECIAL`) và lưu URL dạng `/uploads/...`.
   - Nếu nhập `imageUrl` trực tiếp: chỉ chấp nhận đường dẫn nội bộ `/uploads/...` hoặc URL `http://` / `https://` hợp lệ (từ chối `javascript:`, `data:text/html`...).
   - Không cho phép xóa cứng (`DELETE`) vật phẩm đã có người sở hữu trong `user_store_items` (`409 Conflict`) — quản trị viên dùng cờ `is_active = false` để ngừng bán.
4. **Quy tắc Export / Import sao lưu:**
   - `export`: hỗ trợ 2 định dạng `format=json` (mặc định) và `format=csv`. CSV luôn mã hóa UTF-8 kèm BOM (`\uFEFF`), escape đúng RFC 4180 và vô hiệu hóa ký tự mở đầu công thức (`=`, `+`, `-`, `@`).
   - `import`: hỗ trợ file `.json` và `.csv` UTF-8, dung lượng tối đa **10 MB** mỗi lần nhập, tối đa **20.000 từ** mỗi phiên import (đảm bảo xử lý ổn định trên MySQL local không timeout).
   - Toàn bộ ghi dữ liệu trong `import` JSON và `roadmaps/:id/import` chạy trong MySQL transaction (`prisma.$transaction`) với batch insert để tránh mất toàn vẹn dữ liệu và tối ưu tốc độ.
   - Khi import tiến độ `user_word_progress`: `srs_level` chỉ nhận số nguyên `0..5`; `mastery_status` chỉ nhận `UNLEARNED | LEARNING | MASTERED`; dữ liệu không hợp lệ bị từ chối ở chế độ JSON hoặc bỏ qua kèm báo lỗi ở chế độ CSV.
   - Dữ liệu cá nhân khi import luôn tạo Deck với `is_system = false`, `roadmap_id = null` để không làm lẫn với bộ từ chuẩn của hệ thống.
5. **Chuẩn Response, Kiểu dữ liệu & Giao diện:**
   - Mọi endpoint JSON tuân thủ chuẩn `{ success, data, meta? }` và lỗi `{ success: false, error: { code, message } }` (riêng `GET /api/v1/admin/export` trả stream/file tải về với `Content-Disposition: attachment`).
   - Kiểu dữ liệu dùng chung FE–BE đặt tại `website/packages/shared/src/modules/admin.types.ts`.
   - Giao diện `/admin` tuân thủ Notebook theme (Light/Dark mode), có trạng thái Skeleton/Loading, thông báo Toast thành công/lỗi và hộp thoại xác nhận trước mọi thao tác xóa.

---

## 4. Ngoài phạm vi (Out of Scope)

- **Thương mại hóa & Thanh toán:** Quản lý gói VIP/PRO, mã giảm giá, lịch sử giao dịch VietQR, cổng thanh toán, doanh thu hay hoa hồng Affiliate.
- **Quản trị đa người dùng (User Management):** Xem danh sách người dùng, khóa/xóa tài khoản khác, đổi vai trò `USER`/`ADMIN` qua UI, hoặc điều chỉnh số dư xu thủ công (`ADMIN_ADJUST` trong `coin_transactions` chỉ giữ sẵn trong schema DB cho nhu cầu mở rộng sau này).
- **Quản trị lịch sử AI / Thống kê toàn hệ thống (Analytics Dashboard):** Biểu đồ người dùng hoạt động toàn server, giám sát hàng đợi AI OCR hay cấu hình API key trực tiếp qua UI (cấu hình thực hiện qua `.env`).
- **Sao lưu nhị phân toàn bộ cơ sở dữ liệu MySQL (`mysqldump`) qua web:** Export/Import trên `/admin` phục vụ dữ liệu học tập di động (JSON/CSV); sao lưu cấp DB toàn cục sử dụng script `mysqldump` ở tầng vận hành.
- **Tích hợp lưu trữ đám mây (S3 / Cloudflare R2 / MinIO):** Toàn bộ ảnh vật phẩm cửa hàng ở phiên bản cá nhân lưu trực tiếp tại `website/uploads/`.
- **Màn hình học tập & mua sắm của người dùng cuối:** Trang `/roadmaps`, `/roadmap/[slug]` (thuộc **ROADMAPS**), trang `/store` mua/trang bị vật phẩm (thuộc **GAMIFICATION**), và bảng sửa từng từ chi tiết `/decks/[deckId]` (thuộc **VOCAB**).

---

## 5. Giả định

1. **Mở rộng bộ endpoint CRUD hoàn chỉnh cho CMS từ đặc tả ngắn gọn:** `docs/04-api-design.md` liệt kê các điểm vào đại diện (`POST /admin/roadmaps`, `POST /admin/store/items`, `GET /admin/export`) và `PROJECT.md` bổ sung `/admin/import`. Module **ADMIN** triển khai đầy đủ REST CRUD cho 3 nhóm tài nguyên này (`GET/POST/PATCH/DELETE /admin/roadmaps`, quản lý deck & `POST /admin/roadmaps/:id/import`, `PATCH /admin/roadmaps/:id/decks/reorder`, `GET/POST/PATCH/DELETE /admin/store/items`, `GET /admin/export`, `POST /admin/import`) để đáp ứng đầy đủ thao tác thêm/sửa/xóa/import trong `RoadmapCms`, `StoreCms` và `BackupPanel`.
2. **Phân biệt Guard giữa CMS và Sao lưu cá nhân:** Theo `docs/04-api-design.md`, `GET /admin/export` dùng Guard `Auth` trong khi các endpoint CMS dùng Guard `Admin`. Vì vậy `GET /api/v1/admin/export` và `POST /api/v1/admin/import` cho phép mọi tài khoản đã đăng nhập tự sao lưu/khôi phục dữ liệu của chính mình (cô lập tuyệt đối theo `userId`), còn toàn bộ thao tác quản lý lộ trình và vật phẩm cửa hàng bắt buộc quyền `ADMIN`.
3. **Định dạng gói sao lưu JSON có phiên bản (`schemaVersion: "1.0"`):** Việc gắn `schemaVersion` giúp kiểm tra tính tương thích ngay khi khôi phục và dễ dàng nâng cấp định dạng sao lưu về sau mà không làm hỏng bản sao lưu cũ.
4. **Quy tắc ánh xạ trùng lặp khi Import sao lưu:** Vì các ID tự tăng (`id`) có thể thay đổi khi chuyển máy/database mới, quá trình Import đối chiếu tự nhiên theo tên thư mục (`folder.name`), tên bộ từ trong thư mục (`deck.title` + `folder_id`) và từ tiếng Anh (`word.term` chuẩn hóa `trim().toLowerCase()`) thay vì ép giữ nguyên khóa chính cũ.
5. **Tái sử dụng thư mục `website/uploads/` của `SETUP`:** Ảnh tải lên từ `StoreCms` lưu trực tiếp vào `website/uploads/avatars/` (cho loại `AVATAR`) và `website/uploads/wallpapers/` (cho `WALLPAPER` và `SPECIAL`), tận dụng cấu hình serve tĩnh `/uploads/*` sẵn có trong `main.ts` để hiển thị thống nhất trên cả `/admin` và `/store`.
6. **Liên kết sang quản lý chi tiết từ vựng của bộ từ chuẩn:** Sau khi tạo hoặc import bộ từ chuẩn trong `RoadmapCms`, quản trị viên có thể mở nhanh bộ từ đó tại `/decks/[deckId]` (module **VOCAB**) nếu muốn chỉnh sửa lẻ từng từ hoặc nghe phát âm TTS, tránh trùng lặp giao diện bảng từ giữa **ADMIN** và **VOCAB**.

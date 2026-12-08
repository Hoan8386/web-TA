# User Stories — Module VOCAB (Quản lý Từ vựng, Bộ từ & Phát âm TTS)

## 1. Tóm tắt phạm vi module

Module **VOCAB** chịu trách nhiệm xây dựng kho từ vựng cá nhân không giới hạn và hệ thống phát âm chuẩn cho **Personal Vocabulary App**:

- **Tổ chức phân cấp không giới hạn (`/folders`, `/decks`, `/decks/[deckId]`):** Quản lý cấu trúc `Folder (Thư mục)` → `Deck (Bộ từ vựng)` → `Word (Từ vựng)` hoàn toàn không giới hạn số lượng; hỗ trợ xem đầy đủ 100% nội dung các bộ từ hệ thống thuộc lộ trình (không khóa/paywall).
- **Bảng từ vựng & Quản lý từ (`/words`, `/decks/[deckId]`):** Thêm từ đơn lẻ với đầy đủ trường (`term`, `ipa`, `part_of_speech`, `meaning`, `example_en`, `example_vi`, `audio_url`, `image_url`, `note`), **nhập hàng loạt (Bulk Add qua Paste / CSV / JSON)**, sửa/xóa từ, tìm kiếm **Full-Text** tiếng Anh & tiếng Việt, lọc trạng thái (`Tất cả`, `Đã thuộc`, `Chưa thuộc`), phân trang và **đánh dấu thuộc thủ công**.
- **Phát âm chuẩn TTS (`msedge-tts` + Cache + Fallback):** Dịch vụ Backend sinh audio MP3 bằng Edge Neural Voices (*Aria, Andrew, Sonia, Ryan*, tốc độ `0.75x – 2.0x`), lưu cache cục bộ tại `website/uploads/tts/` theo `(text + voice + speed)` và tự động fallback sang Web Speech API trên trình duyệt khi ngoại tuyến/lỗi mạng.
- **Tích hợp liên module:** Cung cấp kiểu dữ liệu dùng chung (`packages/shared/src/modules/vocabulary.types.ts`), API `POST /decks/:deckId/words/bulk` sẵn sàng cho `AI_GEN` (và mở rộng Chrome Extension sau này), nút chuyển nhanh sang phiên luyện tập (`SRS_PRACTICE`), và vị trí gắn tính năng tạo từ AI trên trang `/words`.

---

## 2. Danh sách User Stories & Acceptance Criteria

### VOCAB-01: Quản lý Thư mục cá nhân (Xem, Tạo, Sửa, Xóa)
**User Story:** Là người học cá nhân, tôi muốn tạo, chỉnh sửa, sắp xếp và xóa các thư mục phân loại không giới hạn, để tổ chức các bộ từ vựng theo chủ đề hoặc mục tiêu học tập một cách gọn gàng.

**Acceptance Criteria:**
- **AC1 (Xem danh sách thư mục):**
  - **Given** người dùng đã đăng nhập và truy cập trang `/decks`.
  - **When** Frontend gọi `GET /api/v1/folders`.
  - **Then** API trả về `200` gồm danh sách thư mục thuộc về người dùng hiện tại, sắp xếp theo `sortOrder ASC, createdAt ASC`, mỗi thư mục kèm `deckCount` (số bộ từ bên trong), `icon`, `color` và `sortOrder`.
- **AC2 (Tạo thư mục mới không giới hạn):**
  - **Given** người dùng đang ở trang `/decks` và mở form tạo thư mục.
  - **When** người dùng nhập tên hợp lệ (`1–100` ký tự sau khi trim), chọn tùy chọn `icon`/`color` và gửi `POST /api/v1/folders`.
  - **Then** hệ thống lưu bản ghi mới vào bảng `folders` gắn với `user_id` hiện tại (không kiểm tra giới hạn số lượng), trả về `201` và hiển thị ngay thư mục mới trên danh sách.
- **AC3 (Chỉnh sửa thư mục):**
  - **Given** thư mục thuộc quyền sở hữu của người dùng hiện tại.
  - **When** người dùng cập nhật tên, `icon`, `color` hoặc `sortOrder` qua `PATCH /api/v1/folders/:folderId`.
  - **Then** API cập nhật thành công (`200`) và phản ánh ngay trên giao diện.
- **AC4 (Xóa thư mục an toàn, không làm mất bộ từ):**
  - **Given** thư mục đang chứa một hoặc nhiều bộ từ cá nhân.
  - **When** người dùng xác nhận xóa thư mục (`DELETE /api/v1/folders/:folderId`).
  - **Then** hệ thống cập nhật `folder_id = null` cho tất cả bộ từ thuộc thư mục đó (chuyển về nhóm "Chưa phân thư mục"), xóa bản ghi thư mục và trả về `200`; không có bộ từ hay từ vựng nào bị xóa theo.
- **AC5 (Từ chối dữ liệu lỗi hoặc truy cập trái phép):**
  - **Given** tên thư mục rỗng/quá 100 ký tự, hoặc `:folderId` không tồn tại / thuộc người dùng khác.
  - **When** gửi yêu cầu tạo/sửa/xóa.
  - **Then** API trả về `400 Bad Request` (lỗi validate) hoặc `404 Not Found` (không tìm thấy / không thuộc quyền sở hữu).

---

### VOCAB-02: Quản lý Bộ từ vựng cá nhân (Xem, Tạo, Sửa, Di chuyển, Xóa)
**User Story:** Là người học cá nhân, tôi muốn tạo, sửa, di chuyển giữa các thư mục và xóa bộ từ vựng cá nhân không giới hạn, để chủ động quản lý tài liệu học của riêng mình.

**Acceptance Criteria:**
- **AC1 (Xem danh sách bộ từ cá nhân kèm tiến độ):**
  - **Given** người dùng truy cập `/decks`.
  - **When** Frontend gọi `GET /api/v1/decks` (có thể truyền tùy chọn `folderId`, `unassigned=true`, `search`, `page`, `limit`).
  - **Then** API trả về `200` danh sách bộ từ cá nhân (`is_system = false`, `user_id = currentUser`) kèm thống kê cho từng bộ từ: `wordCount`, `masteredCount`, `progressPct` (`0–100`), thông tin `folder` và `meta` phân trang.
- **AC2 (Tạo bộ từ cá nhân không giới hạn):**
  - **Given** người dùng nhập tiêu đề (`1–150` ký tự), mô tả tùy chọn (≤ 1000 ký tự) và chọn thư mục hợp lệ (hoặc bỏ trống).
  - **When** gửi `POST /api/v1/decks`.
  - **Then** hệ thống tạo bản ghi `decks` với `user_id = currentUser`, `is_system = false`, trả về `201` và hiển thị ngay bộ từ mới trong danh sách.
- **AC3 (Cập nhật & di chuyển bộ từ sang thư mục khác):**
  - **Given** bộ từ cá nhân thuộc người dùng hiện tại.
  - **When** người dùng gửi `PATCH /api/v1/decks/:deckId` để sửa `title`, `description`, `coverImage`, `sortOrder` hoặc đổi `folderId` (sang thư mục khác của chính mình hoặc `null`).
  - **Then** API kiểm tra `folderId` mới (nếu khác `null`) thuộc đúng người dùng hiện tại, cập nhật bản ghi và trả về `200`.
- **AC4 (Xóa bộ từ cá nhân):**
  - **Given** người dùng bấm xóa một bộ từ cá nhân và xác nhận trên hộp thoại cảnh báo.
  - **When** gửi `DELETE /api/v1/decks/:deckId`.
  - **Then** hệ thống xóa bộ từ cùng các từ vựng và tiến độ gắn với bộ từ đó (cascade trong transaction), trả về `200` và cập nhật lại `deckCount` của thư mục.
- **AC5 (Bảo vệ bộ từ hệ thống và bộ từ của người khác):**
  - **Given** `:deckId` là bộ từ hệ thống (`is_system = true`) hoặc thuộc tài khoản khác.
  - **When** người dùng gửi `PATCH` hoặc `DELETE /api/v1/decks/:deckId`.
  - **Then** API từ chối với `403 Forbidden` (với bộ từ hệ thống) hoặc `404 Not Found` (với bộ từ người khác) và giữ nguyên dữ liệu.

---

### VOCAB-03: Xem chi tiết Bộ từ vựng & Bảng từ phân trang
**User Story:** Là người học tiếng Anh, tôi muốn xem chi tiết một bộ từ vựng (cả bộ từ cá nhân lẫn bộ từ lộ trình hệ thống) kèm bảng từ đầy đủ thông tin và thanh tiến độ, để nắm rõ danh sách từ cần học và bắt đầu ôn tập ngay.

**Acceptance Criteria:**
- **AC1 (Tải chi tiết bộ từ cá nhân và bộ từ hệ thống không bị khóa):**
  - **Given** người dùng mở trang `/decks/[deckId]` với `:deckId` là bộ từ cá nhân của mình hoặc bất kỳ bộ từ hệ thống nào (`is_system = true`).
  - **When** Frontend gọi `GET /api/v1/decks/:deckId?page=1&limit=20`.
  - **Then** API trả về `200` theo chuẩn `{ success: true, data: { deck, stats, words }, meta: { page, limit, total } }`, trong đó:
    - `stats` gồm `totalWords`, `masteredWords`, `learningWords`, `unlearnedWords`, `progressPct`.
    - Mỗi phần tử trong `words` có đầy đủ `id`, `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`, `audioUrl`, `imageUrl`, `note`, `sortOrder` và tiến độ của người dùng hiện tại (`srsLevel`, `masteryStatus`, `isManualMastered`, `nextReviewAt`).
- **AC2 (Hiển thị phân biệt quyền thao tác giữa bộ từ cá nhân và bộ từ hệ thống):**
  - **Given** người dùng đang xem trang `/decks/[deckId]`.
  - **When** `deck.isSystem === true`.
  - **Then** trang vẫn mở khóa 100% danh sách từ, cho phép nghe TTS, tìm kiếm/lọc, đánh dấu thuộc thủ công và bấm nút "Luyện tập" (`/practice?deckId=...`), nhưng ẩn/vô hiệu hóa các nút Thêm/Sửa/Xóa từ của bộ từ hệ thống.
- **AC3 (Phân trang & trạng thái rỗng):**
  - **Given** bộ từ có nhiều hơn `limit` từ (VD: 55 từ, `limit = 20`) hoặc chưa có từ nào (`0` từ).
  - **When** người dùng chuyển trang (`page = 2`) hoặc mở bộ từ trống.
  - **Then** bảng từ tải đúng lát cắt theo `meta`, và với bộ từ trống sẽ hiển thị trạng thái rỗng thân thiện kèm nút "Thêm từ mới" và "Nhập hàng loạt".

---

### VOCAB-04: Tìm kiếm Full-Text & Lọc trạng thái trong Bộ từ
**User Story:** Là người học có bộ từ chứa hàng trăm từ vựng, tôi muốn tìm kiếm nhanh theo từ tiếng Anh hoặc nghĩa tiếng Việt và lọc theo trạng thái đã thuộc/chưa thuộc, để tra cứu và tập trung vào nhóm từ cần ôn.

**Acceptance Criteria:**
- **AC1 (Tìm kiếm Full-Text tiếng Anh và tiếng Việt có dấu):**
  - **Given** bộ từ có chứa các từ như `resilient` ("kiên cường, bền bỉ") và `ubiquitous` ("phổ biến khắp nơi").
  - **When** người dùng nhập từ khóa vào ô tìm kiếm (`GET /api/v1/decks/:deckId?search=bền bỉ` hoặc `search=resil`).
  - **Then** Backend truy vấn tận dụng `FULLTEXT INDEX (term, meaning)` của MySQL (và tự động fallback sang tìm kiếm chứa chuỗi cho từ khóa ngắn < 3 ký tự hoặc tiền tố), trả về chính xác danh sách từ khớp kèm `meta.total` tương ứng.
- **AC2 (Lọc theo trạng thái học):**
  - **Given** bộ từ gồm các từ có tiến độ `MASTERED`, `LEARNING`, `UNLEARNED` và các từ chưa từng học (chưa có dòng trong `user_word_progress`).
  - **When** người dùng chọn bộ lọc `status=MASTERED`, `status=UNLEARNED` hoặc `status=ALL`.
  - **Then** `status=MASTERED` chỉ trả về từ có `mastery_status = 'MASTERED'`; `status=UNLEARNED` trả về từ chưa có bản ghi tiến độ hoặc có `mastery_status IN ('UNLEARNED', 'LEARNING')`; `status=ALL` trả về toàn bộ.
- **AC3 (Kết hợp tìm kiếm + lọc + sắp xếp):**
  - **Given** người dùng vừa nhập `search`, vừa chọn `status=UNLEARNED`, vừa chọn sắp xếp (`sort=createdAt_desc` hoặc `term_asc`).
  - **When** API xử lý truy vấn.
  - **Then** kết quả thỏa mãn đồng thời mọi điều kiện lọc, đặt lại phân trang về `page = 1` và phản hồi dưới 500ms với bộ từ 1.000 từ.

---

### VOCAB-05: Thêm từ vựng đơn lẻ vào Bộ từ cá nhân
**User Story:** Là người học cá nhân, tôi muốn thêm từng từ vựng mới kèm phiên âm IPA, từ loại, nghĩa tiếng Việt, ví dụ song ngữ, ảnh minh họa và ghi chú cá nhân, để xây dựng bộ từ chi tiết theo đúng cách nhớ của mình.

**Acceptance Criteria:**
- **AC1 (Thêm từ đơn lẻ thành công):**
  - **Given** người dùng đang ở trang `/decks/[deckId]` của một bộ từ cá nhân và mở form "Thêm từ".
  - **When** người dùng nhập tối thiểu `term` (tiếng Anh) và `meaning` (nghĩa tiếng Việt), kèm các trường tùy chọn (`ipa`, `partOfSpeech`, `exampleEn`, `exampleVi`, `imageUrl`, `note`) và gửi `POST /api/v1/decks/:deckId/words`.
  - **Then** Backend lưu bản ghi mới vào bảng `words` (charset `utf8mb4` giữ nguyên dấu tiếng Việt và ký tự IPA như `/rɪˈzɪl.jənt/`), trả về `201`, và bảng từ cùng tổng số từ cập nhật ngay.
- **AC2 (Validate đầu vào):**
  - **Given** người dùng bỏ trống `term` hoặc `meaning`, hoặc nhập `imageUrl` sai định dạng URL, hoặc vượt độ dài tối đa của trường.
  - **When** bấm Lưu hoặc gọi thẳng API.
  - **Then** form hiển thị lỗi ngay tại trường vi phạm (Zod) và API trả về `400 Bad Request`.
- **AC3 (Cảnh báo/xử lý trùng từ trong cùng bộ từ):**
  - **Given** trong bộ từ đã tồn tại từ có cùng `term` (so sánh không phân biệt hoa/thường sau khi trim).
  - **When** người dùng thêm lại từ đó mà chưa xác nhận cho phép trùng (`allowDuplicate` mặc định `false`).
  - **Then** API trả về `409 Conflict` kèm thông tin từ đã tồn tại để người dùng chọn sửa từ cũ hoặc xác nhận vẫn thêm mới (VD: từ đa nghĩa khác từ loại).

---

### VOCAB-06: Nhập từ vựng hàng loạt (Bulk Add qua Paste / CSV / JSON)
**User Story:** Là người học muốn nạp nhanh danh sách hàng chục hoặc hàng trăm từ vựng từ file học liệu, AI hoặc ghi chú, tôi muốn dán danh sách văn bản, tải file CSV/JSON và xem trước trước khi lưu hàng loạt vào bộ từ, để tiết kiệm thời gian nhập liệu.

**Acceptance Criteria:**
- **AC1 (Hỗ trợ 3 hình thức nhập & Xem trước trên giao diện):**
  - **Given** người dùng mở modal "Nhập hàng loạt" tại `/decks/[deckId]`.
  - **When** người dùng chọn một trong 3 chế độ:
    1. **Dán văn bản (Paste):** mỗi dòng một từ theo dấu phân tách tùy chọn (`Tab`, `-`, `|`, `,`), tối thiểu `term` và `meaning` (hỗ trợ mở rộng `term | ipa | partOfSpeech | meaning | exampleEn | exampleVi`).
    2. **CSV:** dán hoặc chọn tệp `.csv` UTF-8 có dòng tiêu đề (`term,meaning,ipa,part_of_speech,example_en,example_vi,note`).
    3. **JSON:** dán mảng JSON hoặc tải tệp `.json` chuẩn theo schema từ vựng.
  - **Then** giao diện phân tích cú pháp, hiển thị bảng xem trước gồm số dòng hợp lệ, đánh dấu rõ từng dòng lỗi (thiếu `term`/`meaning`), cho phép chỉnh sửa/bỏ chọn dòng trước khi bấm "Lưu hàng loạt".
- **AC2 (Lưu hàng loạt qua API không giới hạn tổng kho từ):**
  - **Given** mảng từ hợp lệ được gửi tới `POST /api/v1/decks/:deckId/words/bulk` (bao gồm cả từ UI Bulk Add, module `AI_GEN` hoặc Chrome Extension trong tương lai).
  - **When** Backend xử lý yêu cầu (mỗi request cho phép tối đa `500` từ; bộ từ không giới hạn tổng số từ).
  - **Then** Backend chèn tất cả các từ hợp lệ trong transaction, xử lý trùng lặp theo tham số `duplicateStrategy` (`skip` mặc định | `overwrite` | `allow`), trả về `201` kèm `{ insertedCount, updatedCount, skippedCount, words, errors }` và cập nhật lại bảng từ.
- **AC3 (Xử lý dữ liệu lỗi từng phần hoặc định dạng sai):**
  - **Given** người dùng tải tệp CSV/JSON sai cú pháp hoặc gửi payload rỗng / vượt quá `500` từ mỗi lượt.
  - **When** phân tích hoặc gọi `POST /api/v1/decks/:deckId/words/bulk`.
  - **Then** hệ thống báo lỗi rõ ràng (`400 Bad Request`) và không ghi dữ liệu rác vào DB.

---

### VOCAB-07: Chỉnh sửa & Xóa từ vựng cá nhân
**User Story:** Là người học cá nhân, tôi muốn chỉnh sửa nội dung, bổ sung ghi chú/ví dụ hoặc xóa các từ không còn cần thiết (đơn lẻ hoặc chọn nhiều từ), để kho từ vựng luôn chính xác và tinh gọn.

**Acceptance Criteria:**
- **AC1 (Chỉnh sửa nội dung từ và ghi chú):**
  - **Given** từ vựng thuộc một bộ từ cá nhân của người dùng hiện tại.
  - **When** người dùng sửa một hoặc nhiều trường (`term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`, `imageUrl`, `note`) và gửi `PATCH /api/v1/words/:wordId`.
  - **Then** API cập nhật bản ghi trong `words`, giữ nguyên tiến độ SRS của từ trong `user_word_progress`, trả về `200` với dữ liệu mới; nếu `term` thay đổi thì làm mới liên kết `audioUrl` tự sinh trước đó để phát âm khớp từ mới.
- **AC2 (Xóa từ vựng đơn lẻ):**
  - **Given** người dùng bấm xóa một từ trong bộ từ cá nhân và xác nhận.
  - **When** gửi `DELETE /api/v1/words/:wordId`.
  - **Then** API xóa từ khỏi bảng `words` (cascade xóa bản ghi `user_word_progress` liên quan), trả về `200` và cập nhật lại bộ đếm tổng từ / tiến độ bộ từ.
- **AC3 (Xóa nhiều từ đã chọn cùng lúc):**
  - **Given** người dùng tick chọn nhiều từ trên bảng từ thuộc bộ từ cá nhân và bấm "Xóa các từ đã chọn".
  - **When** gửi `DELETE /api/v1/decks/:deckId/words/bulk` với danh sách `wordIds`.
  - **Then** Backend chỉ xóa các từ thuộc đúng `deckId` và thuộc quyền sở hữu của người dùng, trả về `200` kèm `{ deletedCount }`.
- **AC4 (Ngăn sửa/xóa từ thuộc bộ từ hệ thống hoặc người khác):**
  - **Given** `:wordId` thuộc bộ từ `is_system = true` hoặc thuộc tài khoản khác.
  - **When** gọi `PATCH` hoặc `DELETE /api/v1/words/:wordId`.
  - **Then** API trả về `403 Forbidden` hoặc `404 Not Found` và không thay đổi dữ liệu.

---

### VOCAB-08: Đánh dấu thuộc thủ công (`Đã thuộc` / `Chưa thuộc`)
**User Story:** Là người học đã biết sẵn một số từ cơ bản trong bộ từ, tôi muốn đánh dấu thủ công trạng thái "Đã thuộc" hoặc bỏ đánh dấu về "Chưa thuộc", để bỏ qua những từ đã nắm vững và phản ánh đúng tiến độ học thực tế.

**Acceptance Criteria:**
- **AC1 (Đánh dấu thủ công "Đã thuộc"):**
  - **Given** một từ bất kỳ (thuộc bộ từ cá nhân hoặc bộ từ hệ thống) đang ở trạng thái `UNLEARNED` hoặc `LEARNING` (hoặc chưa có bản ghi tiến độ).
  - **When** người dùng bấm nút đánh dấu thuộc (`PATCH /api/v1/words/:wordId/mastery` với `{ mastered: true }`).
  - **Then** Backend upsert bản ghi `user_word_progress` cho `(currentUser, wordId)` với `mastery_status = 'MASTERED'`, `is_manual_mastered = true`, `srs_level = 5`, `next_review_at = NOW() + 30 ngày`, trả về `200` kèm tiến độ mới của từ; UI cập nhật badge "Đã thuộc" và tính lại `%` tiến độ bộ từ ngay lập tức.
- **AC2 (Bỏ đánh dấu thủ công về "Chưa thuộc"):**
  - **Given** một từ đang có `mastery_status = 'MASTERED'`.
  - **When** người dùng bấm bỏ đánh dấu (`PATCH /api/v1/words/:wordId/mastery` với `{ mastered: false }`).
  - **Then** Backend cập nhật `mastery_status = 'UNLEARNED'`, `is_manual_mastered = false`, `srs_level = 0`, `next_review_at = NOW()`, trả về `200` để từ quay lại danh sách cần học/ôn tập; UI cập nhật badge và `%` tiến độ bộ từ ngay lập tức.
- **AC3 (Độc lập theo từng người dùng):**
  - **Given** người dùng đánh dấu thuộc một từ nằm trong bộ từ hệ thống (`is_system = true`).
  - **When** thao tác hoàn tất.
  - **Then** chỉ bản ghi `user_word_progress` của người dùng hiện tại thay đổi, không ảnh hưởng tới dữ liệu gốc của bảng `words` hay tiến độ của tài khoản khác.

---

### VOCAB-09: Kho từ vựng tổng hợp (`/words`)
**User Story:** Là người học tích lũy nhiều bộ từ ở nhiều thư mục khác nhau, tôi muốn có một màn hình Kho từ tổng hợp để tìm kiếm, lọc và quản lý nhanh tất cả từ vựng cá nhân tại một nơi duy nhất.

**Acceptance Criteria:**
- **AC1 (Liệt kê, tìm kiếm và lọc xuyên suốt mọi bộ từ):**
  - **Given** người dùng đã đăng nhập và mở trang `/words`.
  - **When** Frontend gọi `GET /api/v1/words` với các tham số tùy chọn `search`, `folderId`, `deckId`, `status` (`ALL` | `MASTERED` | `UNLEARNED`), `page`, `limit`.
  - **Then** API trả về `200` danh sách từ vựng thuộc các bộ từ cá nhân của người dùng (và tùy chọn bao gồm bộ từ hệ thống đã học qua tham số `includeSystem=true`), mỗi từ hiển thị tên bộ từ (`deckTitle`) để dễ nhận diện và bấm chuyển nhanh tới `/decks/[deckId]`.
- **AC2 (Thao tác nhanh trên từng dòng từ):**
  - **Given** bảng kho từ tổng đang hiển thị kết quả.
  - **When** người dùng bấm nghe phát âm TTS, bật/tắt "Đã thuộc", sửa hoặc xóa một từ cá nhân ngay tại `/words`.
  - **Then** thao tác gọi đúng API tương ứng và cập nhật trạng thái ngay trên bảng mà không cần tải lại toàn trang.
- **AC3 (Điểm mở rộng sẵn cho module AI_GEN):**
  - **Given** thanh công cụ trên trang `/words` được thiết kế mở theo `PROJECT.md`.
  - **When** module `VOCAB` hoàn thiện trang `/words`.
  - **Then** bố cục thanh công cụ có vùng slot rõ ràng để module `AI_GEN` gắn nút mở Modal Tạo từ bằng AI mà không phải viết lại trang `/words`.

---

### VOCAB-10: Phát âm từ vựng & câu ví dụ bằng Edge Neural TTS kèm Cache cục bộ
**User Story:** Là người học muốn rèn phát âm chuẩn Anh-Anh / Anh-Mỹ, tôi muốn bấm nút loa trên bất kỳ từ vựng hoặc câu ví dụ nào để nghe giọng đọc tự nhiên theo đúng giọng và tốc độ đã cài đặt, đồng thời phát lại tức thì nhờ bộ nhớ đệm cục bộ.

**Acceptance Criteria:**
- **AC1 (Sinh và phát âm thanh Edge Neural TTS lần đầu):**
  - **Given** người dùng đã cài đặt giọng đọc (`Aria`, `Andrew`, `Sonia`, `Ryan`) và tốc độ (`0.75x – 2.0x`) trong `audio.store.ts` và bấm nút loa trên một từ hoặc câu ví dụ.
  - **When** Frontend gửi yêu cầu tới `POST /api/v1/tts/synthesize` với `{ text, voice, speed }` (có thể kèm `wordId` tùy chọn).
  - **Then** Backend chuẩn hóa văn bản, tính khóa hash xác định từ `(normalizedText + voice + speed)`, gọi `msedge-tts` ánh xạ đúng giọng Neural (`en-US-AriaNeural`, `en-US-AndrewNeural`, `en-GB-SoniaNeural`, `en-GB-RyanNeural`), lưu tệp `.mp3` vào `website/uploads/tts/<hash>.mp3`, và trả về `200` với `{ audioUrl: "/uploads/tts/<hash>.mp3", cached: false }`; trình phát phát ngay âm thanh.
- **AC2 (Tái sử dụng file cache cục bộ, không gọi lại Edge TTS):**
  - **Given** tệp `website/uploads/tts/<hash>.mp3` đã tồn tại từ lần phát trước cho cùng `(normalizedText + voice + speed)`.
  - **When** người dùng bấm nghe lại từ/câu đó (tại bảng từ, `/words`, `/settings` hoặc màn hình luyện tập).
  - **Then** Backend kiểm tra thấy tệp cache đã tồn tại, trả về ngay `{ audioUrl: "/uploads/tts/<hash>.mp3", cached: true }` mà không tạo request mạng tới dịch vụ Edge TTS.
- **AC3 (Ưu tiên audio tùy chỉnh & bảo vệ đầu vào TTS):**
  - **Given** client gửi `text` rỗng, vượt quá `300` ký tự, `voice` ngoài 4 giọng hợp lệ, hoặc `speed` ngoài `[0.75, 2.0]`.
  - **When** gọi `POST /api/v1/tts/synthesize`.
  - **Then** API trả về `400 Bad Request` và không ghi tệp rác lên đĩa; đồng thời mọi tên tệp cache chỉ sinh từ mã băm SHA-256 hex nhằm tuyệt đối tránh lỗ hổng path traversal.

---

### VOCAB-11: Cơ chế Fallback phát âm Web Speech API khi ngoại tuyến / lỗi dịch vụ TTS
**User Story:** Là người học đôi khi ôn từ khi mạng chập chờn hoặc ngoại tuyến trên máy cá nhân, tôi muốn hệ thống tự động chuyển sang phát âm bằng trình duyệt khi dịch vụ Edge TTS gặp lỗi, để việc học không bao giờ bị gián đoạn.

**Acceptance Criteria:**
- **AC1 (Tự động fallback khi Backend TTS lỗi hoặc mất mạng):**
  - **Given** người dùng bấm nút nghe phát âm trên bảng từ, nhưng API `POST /api/v1/tts/synthesize` trả lỗi `502`/`503` hoặc không kết nối được mạng.
  - **When** trình phát `tts-player` nhận lỗi phát/tải audio.
  - **Then** `tts-player` tự động gọi `window.speechSynthesis` với `utterance.text`, ánh xạ `lang` (`en-US` cho `Aria`/`Andrew`, `en-GB` cho `Sonia`/`Ryan`) và `rate = ttsSpeed`, phát âm thanh bình thường mà không hiển thị lỗi chặn màn hình.
- **AC2 (Ngăn chồng âm thanh khi bấm nhiều nút loa liên tiếp):**
  - **Given** hệ thống đang phát âm thanh của từ A (dù bằng MP3 hay Web Speech API).
  - **When** người dùng bấm nút loa của từ B.
  - **Then** âm thanh của từ A được dừng ngay lập tức trước khi phát từ B, và trạng thái biểu tượng loa đang phát chỉ hiển thị trên từ B.
- **AC3 (Trình duyệt không hỗ trợ Web Speech API và API TTS cũng lỗi):**
  - **Given** cả Edge TTS đều không khả dụng lẫn `window.speechSynthesis` không tồn tại trên trình duyệt.
  - **When** người dùng bấm nghe phát âm.
  - **Then** ứng dụng hiển thị toast thông báo nhẹ ("Không thể phát âm lúc này, vui lòng kiểm tra kết nối mạng") và không gây crash trang.

---

## 3. Business Rules & Giới hạn

1. **Không giới hạn kho từ vựng & Không thương mại hóa:**
   - Không giới hạn tổng số thư mục, số bộ từ hay tổng số từ vựng của mỗi người dùng.
   - Không khóa bất kỳ bộ từ hệ thống (`is_system = true`) nào; mọi người dùng đã đăng nhập đều xem được 100% từ, nghe TTS và đánh dấu thuộc trên tiến độ cá nhân.
2. **Phân quyền sở hữu dữ liệu:**
   - Mọi endpoint `/folders`, `/decks`, `/words`, `/tts` đều yêu cầu đăng nhập (`JwtAuthGuard`).
   - Người dùng chỉ được xem danh sách thư mục và bộ từ cá nhân thuộc `user_id` của chính mình (và được **đọc** các bộ từ `is_system = true`).
   - Người dùng chỉ được tạo/sửa/xóa trên thư mục, bộ từ và từ vựng thỏa mãn `user_id === currentUser.id && is_system === false`.
3. **Ràng buộc dữ liệu & Validation:**
   - **Folder:** `name` bắt buộc (`1–100` ký tự sau trim), `icon` (≤ 50 ký tự, tùy chọn), `color` (mã màu hex/token ≤ 30 ký tự, tùy chọn), `sortOrder` (số nguyên `≥ 0`).
   - **Deck:** `title` bắt buộc (`1–150` ký tự sau trim), `description` (≤ 1000 ký tự, tùy chọn), `coverImage` (URL/path hợp lệ ≤ 500 ký tự, tùy chọn), `sortOrder` (số nguyên `≥ 0`).
   - **Word:** `term` bắt buộc (`1–150` ký tự), `meaning` bắt buộc (`1–500` ký tự), `ipa` (≤ 150 ký tự), `partOfSpeech` (≤ 50 ký tự, gợi ý chuẩn `noun`, `verb`, `adj`, `adv`, `phrase`, `prep`, `conj`, `idiom`, `other` nhưng vẫn cho phép nhập tự do tiếng Anh/Việt ngắn gọn), `exampleEn` (≤ 1000 ký tự), `exampleVi` (≤ 1000 ký tự), `note` (≤ 2000 ký tự), `audioUrl` & `imageUrl` (≤ 500 ký tự, chỉ chấp nhận `http://`, `https://` hoặc `/uploads/...`).
   - Toàn bộ bảng sử dụng MySQL `InnoDB`, charset `utf8mb4`, collation `utf8mb4_unicode_ci` để lưu trọn vẹn tiếng Việt có dấu, phiên âm IPA và emoji.
4. **Giới hạn kỹ thuật an toàn cho Bulk Add & Phân trang:**
   - Phân trang mặc định `page = 1`, `limit = 20`, tối đa `limit = 100` bản ghi/trang.
   - Mỗi lần gọi `POST /decks/:deckId/words/bulk` chấp nhận tối đa **500 từ/request** (để tránh quá tải payload/transaction); nếu người dùng nhập tệp lớn hơn 500 từ, Frontend tự động chia nhỏ thành nhiều batch tuần tự (không giới hạn tổng số từ trong bộ từ).
   - Kích thước tệp CSV/JSON tải lên phía Frontend để parse Bulk Add tối đa **5 MB**.
5. **Quy tắc tìm kiếm Full-Text:**
   - Với từ khóa dài `≥ 3` ký tự: ưu tiên truy vấn bằng MySQL `FULLTEXT INDEX (term, meaning)` (`BOOLEAN MODE` hỗ trợ tiền tố `*`, thoát các ký tự toán tử đặc biệt `+ - @ < > ~ * " ( )` để tránh lỗi cú pháp SQL).
   - Với từ khóa ngắn `< 3` ký tự (do `innodb_ft_min_token_size` mặc định của MySQL là 3) hoặc truy vấn không trả kết quả theo token đầy đủ: fallback an toàn sang tìm kiếm `LIKE '%keyword%'` (được parametrize qua Prisma) để không bỏ sót từ ngắn như `"go"`, `"in"`, `"ăn"`.
6. **Quy tắc đánh dấu thuộc thủ công (`mastery`):**
   - Đánh dấu `mastered: true` đặt `mastery_status = 'MASTERED'`, `is_manual_mastered = true`, `srs_level = 5`, `next_review_at = NOW() + 30 ngày` (tránh báo quá hạn ôn ngay lập tức và đồng bộ với biểu đồ cấp độ SRS).
   - Bỏ đánh dấu `mastered: false` đặt `mastery_status = 'UNLEARNED'`, `is_manual_mastered = false`, `srs_level = 0`, `next_review_at = NOW()`.
7. **Quy tắc TTS & Cache:**
   - Hỗ trợ 4 giọng chuẩn: `Aria` (`en-US-AriaNeural`), `Andrew` (`en-US-AndrewNeural`), `Sonia` (`en-GB-SoniaNeural`), `Ryan` (`en-GB-RyanNeural`); tốc độ `[0.75, 2.0]`.
   - Độ dài văn bản gửi tới TTS tối đa **300 ký tự** mỗi lần phát (đủ cho mọi từ, cụm từ và câu ví dụ).
   - Tên tệp cache tạo bằng `SHA-256(normalizedText + '|' + voice + '|' + speed.toFixed(2)) + '.mp3'` lưu trong `website/uploads/tts/` và phục vụ tĩnh qua `/uploads/tts/...`.

---

## 4. Ngoài phạm vi (Out of Scope)

- **Lộ trình học & Ghim lộ trình:** Trang `/roadmaps`, `/roadmap/[slug]`, lọc category lộ trình và ghim lộ trình lên Dashboard (thuộc module **ROADMAPS**).
- **Thuật toán SRS & 6 Chế độ luyện tập:** Phiên học Flashcard, Quiz, Typing, Listening, Matching, Mixed/Arcade, tính lịch sử phiên học và Modal Ôn tập SRS Lv0–Lv5 (thuộc **SRS_PRACTICE** & **PRACTICE_MODES** — module **VOCAB** chỉ đọc trạng thái tiến độ để hiển thị/lọc và cập nhật đánh dấu thuộc thủ công).
- **AI tạo từ & OCR:** Sinh từ theo chủ đề, giải nghĩa đọc hiểu bôi đen, trích xuất từ từ ảnh/PDF/DOCX (thuộc **AI_GEN** — module **VOCAB** chỉ cung cấp sẵn endpoint Bulk Add và slot nút trên `/words`).
- **Gamification & Thưởng xu:** Đánh dấu thuộc thủ công **không** cộng xu và **không** tính Streak/Heatmap (thuộc **GAMIFICATION**).
- **Quản trị bộ từ chuẩn & Sao lưu toàn hệ thống:** CMS tạo/sửa bộ từ hệ thống `is_system = true` và Export/Import sao lưu toàn bộ dữ liệu tài khoản (thuộc **ADMIN**).
- **Cài đặt mặc định giọng/tốc độ TTS:** Trang `/settings` và lưu `tts_voice`/`tts_speed` vào bảng `users` (thuộc **AUTH** — **VOCAB** chỉ đọc từ `audio.store.ts` và cung cấp dịch vụ sinh/cache audio).
- **Chrome Extension:** Ứng dụng tiện ích trình duyệt lưu từ nhanh là phần mở rộng ngoài phạm vi web MVP.
- **Paywall / VIP / Giới hạn số từ:** Loại bỏ hoàn toàn theo mục tiêu phiên bản cá nhân.

---

## 5. Giả định

1. **Bổ sung đầy đủ REST endpoints CRUD và TTS trên nền `docs/04-api-design.md`:** Bên cạnh các endpoint nền tảng đã liệt kê (`GET/POST /folders`, `GET /decks/:deckId`, `POST /decks`, `POST /decks/:deckId/words/bulk`, `PATCH /words/:wordId`, `PATCH /words/:wordId/mastery`, `DELETE /words/:wordId`), module **VOCAB** hoàn thiện thêm: `PATCH/DELETE /folders/:folderId`, `GET /decks`, `PATCH/DELETE /decks/:deckId`, `POST /decks/:deckId/words`, `DELETE /decks/:deckId/words/bulk`, `GET /words` (cho trang Kho từ tổng `/words`) và `POST /tts/synthesize` (phục vụ chung cho bảng từ, trang luyện tập và nút "Nghe thử" của module `AUTH`).
2. **Xóa thư mục không xóa bộ từ bên trong:** Để tránh người học vô tình mất dữ liệu khi dọn dẹp cấu trúc thư mục, việc xóa một `Folder` sẽ chuyển `folder_id` của các `Deck` con về `null` ("Chưa phân thư mục") thay vì xóa dây chuyền.
3. **Đồng bộ đánh dấu thuộc thủ công với cấp SRS:** Đặt `srs_level = 5` và `next_review_at = NOW() + 30 ngày` khi đánh dấu `MASTERED` thủ công (và đặt về `srs_level = 0`, `next_review_at = NOW()` khi bỏ đánh dấu) giúp thống kê tiến độ `%` của bộ từ, Dashboard và bảng phân bổ SRS của `SRS_PRACTICE` nhất quán một nguồn sự thật duy nhất.
4. **Chiến lược mặc định chống trùng từ khi Bulk Add là `skip`:** Khi nhập hàng loạt từ CSV/JSON/Paste hoặc từ `AI_GEN`, hệ thống mặc định bỏ qua các từ trùng `term` (không phân biệt hoa/thường) đã có trong cùng bộ từ và báo rõ số lượng `skippedCount` trong kết quả; người dùng hoặc client có thể truyền `duplicateStrategy = "overwrite"` hoặc `"allow"` khi cần.
5. **Trang `/words` mặc định hiển thị từ vựng thuộc các bộ từ cá nhân:** Giúp người học quản lý nhanh kho từ tự tạo mà không bị lẫn hàng nghìn từ của bộ từ hệ thống chưa từng đụng tới; cung cấp bộ lọc tùy chọn (`includeSystem=true`) nếu muốn tìm cả trong các bộ từ hệ thống đã có tiến độ học.
6. **Chế độ Mock cho TTS trong kiểm thử tự động offline:** Dịch vụ `msedge-tts` trong `apps/api/src/modules/vocabulary/` hỗ trợ inject/mock adapter khi chạy test Jest (hoặc khi biến môi trường `TTS_MOCK=true`) để kiểm thử luồng tạo cache file và API hoàn toàn offline, không phụ thuộc kết nối internet tới Microsoft Edge.

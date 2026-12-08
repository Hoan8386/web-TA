# User Stories — Module SRS_PRACTICE (Thuật toán SRS Lv0–Lv5, Modal Ôn tập SRS, Phiên học & 3 Chế độ Flashcard, Quiz, Typing)

## 1. Tóm tắt phạm vi module

Module **SRS_PRACTICE** là lõi học tập của **Personal Vocabulary App**, chịu trách nhiệm vận hành thuật toán lặp lại ngắt quãng **SRS (Lv0–Lv5)**, quản lý vòng đời phiên luyện tập, cung cấp **Modal Ôn tập SRS**, lưu lịch sử học và triển khai **3 chế độ luyện tập nền tảng** (Flashcard, Quiz, Typing):

- **Động cơ thuật toán SRS Lv0–Lv5 (`user_word_progress`):** Tính toán lên/hạ cấp độ ghi nhớ và lịch ôn tiếp theo (`Lv0: 0 ngày`, `Lv1: +1 ngày`, `Lv2: +3 ngày`, `Lv3: +7 ngày`, `Lv4: +14 ngày`, `Lv5: +30 ngày / MASTERED`) hoàn toàn minh bạch, nhất quán với `VOCAB`, `ROADMAPS` và `GAMIFICATION`.
- **Thống kê & Modal Ôn tập SRS (`GET /api/v1/srs/summary`, `components/srs/`):** Hiển thị phân bổ số từ theo từng cấp độ `Lv0–Lv5`, tổng số từ đến hạn ôn (`next_review_at <= NOW()`), cho phép lọc ôn theo từng cấp độ hoặc toàn bộ từ đến hạn, tái sử dụng trực tiếp trên `/practice`, `/roadmap/[slug]` và `/home` (`DASHBOARD`).
- **API Vòng đời phiên học & Lịch sử (`POST /practice/sessions/start`, `POST /practice/sessions/:id/finish`, `POST /practice/sessions/:id/abandon`, `GET /practice/history`):** Lọc nguồn từ linh hoạt (theo Deck, Roadmap, cấp độ SRS, trạng thái, số lượng `10/20/30/Tất cả`, thứ tự `Ngẫu nhiên/Theo danh sách`), cập nhật SRS nguyên tử trong MySQL Transaction, phát sự kiện `practice.completed` đồng bộ qua `emitAsync` tới `GAMIFICATION` để cộng xu/streak tức thì, và lưu lịch sử chi tiết.
- **Trang `/practice` & 3 Chế độ luyện tập cốt lõi (`components/practice/`, `stores/practice.store.ts`):**
  1. **Flashcard (`+5 xu`):** Lật thẻ mượt bằng Framer Motion, phím tắt (`Space`, `Ctrl+←/→`, `Ctrl+S`), đổi chiều `EN→VN` / `VN→EN`, ô gõ kiểm tra nghĩa nhanh.
  2. **Quiz / Trắc nghiệm (`+10 xu`, 30s):** Chọn 1 trong 4 đáp án có đồng hồ đếm ngược 30 giây.
  3. **Typing / Gõ từ vựng (`+10 xu`, 30s):** Nhìn nghĩa tiếng Việt & gợi ý, gõ từ tiếng Anh trong 30 giây.
- **Kiến trúc mở sẵn cho `PRACTICE_MODES` & `DASHBOARD`:** Định nghĩa hợp đồng kiểu dùng chung tại `packages/shared/src/modules/practice.types.ts`, API hooks tại `features/practice/`, store phiên học tại `stores/practice.store.ts`, và cơ chế đăng ký chế độ (mode registry) tại `/practice` để module `PRACTICE_MODES` cắm thêm 3 chế độ (`LISTENING`, `MATCHING`, `MIXED_ARCADE`) mà không phải viết lại luồng phiên học.

---

## 2. Danh sách User Stories & Acceptance Criteria

### SRS_PRACTICE-01: Thuật toán Lặp lại ngắt quãng SRS (Lv0–Lv5)
**User Story:** Là người học tiếng Anh muốn ghi nhớ từ vựng dài hạn thay vì học vẹt, tôi muốn hệ thống tự động tăng/giảm cấp độ SRS và hẹn ngày ôn tiếp theo dựa trên kết quả trả lời đúng hay sai của từng từ, để luôn ôn đúng từ sắp quên vào đúng thời điểm.

**Acceptance Criteria:**
- **AC1 (Tăng cấp SRS & hẹn lịch ôn khi trả lời đúng):**
  - **Given** một từ đang ở cấp `prevLevel` (nếu chưa có bản ghi trong `user_word_progress` thì `prevLevel = 0`) và người học trả lời đúng (`isCorrect = true`) tại thời điểm `now`.
  - **When** động cơ SRS tính trạng thái mới.
  - **Then** cấp độ mới là `newLevel = Math.min(prevLevel + 1, 5)`, thời điểm ôn tiếp theo `nextReviewAt` bằng `now` cộng đúng số ngày theo bảng chu kỳ (`Lv1: +1 ngày`, `Lv2: +3 ngày`, `Lv3: +7 ngày`, `Lv4: +14 ngày`, `Lv5: +30 ngày`), `correctCount` tăng `1`, `lastReviewedAt = now`; `masteryStatus = 'MASTERED'` nếu `newLevel === 5` và `'LEARNING'` nếu `newLevel` thuộc `1..4`.
- **AC2 (Hạ về Lv0 & hẹn ôn lại ngay khi trả lời sai):**
  - **Given** một từ đang ở bất kỳ cấp độ nào (`0..5`, kể cả từ từng được đánh dấu `MASTERED` hoặc `is_manual_mastered = true`) và người học trả lời sai (`isCorrect = false`) tại thời điểm `now`.
  - **When** động cơ SRS tính trạng thái mới.
  - **Then** hệ thống đặt `newLevel = 0`, `nextReviewAt = now` (đến hạn ôn lại ngay), `wrongCount` tăng `1`, `lastReviewedAt = now`, `masteryStatus = 'LEARNING'` và `isManualMastered = false`.
- **AC3 (Xử lý nhất quán khi cùng một từ xuất hiện nhiều lần trong một phiên):**
  - **Given** một phiên học (VD: người học làm lại câu sai hoặc phiên trộn từ) gửi nhiều bản ghi kết quả cho cùng một `wordId`.
  - **When** Backend áp dụng chuyển đổi SRS theo thứ tự các lượt trả lời trong phiên.
  - **Then** mỗi bản ghi trong `practice_session_items` lưu đúng cặp `(prevSrsLevel, newSrsLevel)` nối tiếp nhau, và trạng thái cuối cùng trong `user_word_progress` khớp đúng với kết quả lượt cuối cùng mà không bị lỗi ghi đè hay trùng khóa duy nhất `(user_id, word_id)`.

---

### SRS_PRACTICE-02: Thống kê phân bổ cấp độ SRS & số từ đến hạn ôn (`GET /api/v1/srs/summary`)
**User Story:** Là người học cá nhân, tôi muốn xem tổng quan số lượng từ của mình ở từng cấp độ `Lv0` đến `Lv5` và số từ đang đến hạn cần ôn ngay, để biết chính xác khối lượng cần ôn tập hôm nay.

**Acceptance Criteria:**
- **AC1 (Trả về phân bổ đầy đủ 6 cấp độ `Lv0–Lv5` và `dueCount`):**
  - **Given** người dùng đã đăng nhập và có các bản ghi tiến độ ở nhiều cấp độ khác nhau trong `user_word_progress`.
  - **When** Frontend gọi `GET /api/v1/srs/summary`.
  - **Then** API trả về `200` theo chuẩn `{ success: true, data: { totalTrackedWords, totalDueCount, masteredCount, levels } }`, trong đó `levels` luôn đủ đúng 6 phần tử cho `level = 0..5`, mỗi phần tử gồm `{ level, intervalDays, totalCount, dueCount }` với `dueCount` đếm chính xác các bản ghi thỏa `next_review_at IS NOT NULL AND next_review_at <= NOW()`.
- **AC2 (Lọc phạm vi thống kê theo `deckId` hoặc `roadmapId`):**
  - **Given** người dùng đang xem chi tiết một bộ từ hoặc một lộ trình cụ thể.
  - **When** gọi `GET /api/v1/srs/summary?deckId=<deckId>` hoặc `GET /api/v1/srs/summary?roadmapId=<roadmapId>`.
  - **Then** API xác thực quyền truy cập nguồn (bộ từ cá nhân của user, bộ từ hệ thống `is_system = true`, hoặc lộ trình `is_published = true`) và chỉ tính phân bổ `Lv0–Lv5` cùng `dueCount` trên tập từ thuộc đúng phạm vi đó; trả `404 Not Found` nếu `deckId`/`roadmapId` không tồn tại hoặc không thuộc quyền xem.
- **AC3 (Trạng thái ban đầu khi người dùng chưa có dữ liệu ôn tập):**
  - **Given** tài khoản mới chưa có bản ghi nào trong `user_word_progress`.
  - **When** gọi `GET /api/v1/srs/summary`.
  - **Then** API trả về `200` với `totalTrackedWords = 0`, `totalDueCount = 0`, `masteredCount = 0` và 6 mục `levels` đều có `totalCount = 0, dueCount = 0` (không trả `null` hay thiếu cấp độ).

---

### SRS_PRACTICE-03: Modal Ôn tập SRS trực quan (`components/srs/`)
**User Story:** Là người học muốn chủ động ôn đúng nhóm từ sắp quên, tôi muốn mở Modal Ôn tập SRS để xem biểu đồ phân bổ `Lv0–Lv5`, chọn lọc theo từng cấp độ hoặc tất cả từ đến hạn và vào luyện tập ngay bằng chế độ yêu thích.

**Acceptance Criteria:**
- **AC1 (Hiển thị trực quan 6 cấp độ SRS & số từ đến hạn):**
  - **Given** người dùng mở `SrsReviewModal` (từ `/practice`, `/roadmap/[slug]` hoặc nút Ôn tập SRS trên `/home`).
  - **When** modal tải xong dữ liệu từ `useSrsSummary(scope)`.
  - **Then** modal hiển thị rõ tổng số từ đến hạn (`totalDueCount`), 6 thẻ/cột ứng với `Lv0 (Ôn ngay)`, `Lv1 (1 ngày)`, `Lv2 (3 ngày)`, `Lv3 (7 ngày)`, `Lv4 (14 ngày)`, `Lv5 (30 ngày - Đã thuộc)` kèm `totalCount` và huy hiệu `dueCount` của từng cấp.
- **AC2 (Chọn phạm vi cấp độ & chế độ luyện tập để bắt đầu ngay):**
  - **Given** có ít nhất 1 từ đến hạn ôn (hoặc có từ ở cấp độ được chọn).
  - **When** người dùng chọn mục tiêu ôn (`Tất cả từ đến hạn` hoặc tick 1 hay nhiều cấp `Lv0..Lv5`), chọn tùy chọn chỉ lấy từ đến hạn (`dueOnly`), chọn chế độ luyện tập (`FLASHCARD`, `QUIZ`, `TYPING`, và tự động hiển thị thêm các chế độ do `PRACTICE_MODES` đăng ký) rồi bấm **"Bắt đầu ôn tập"**.
  - **Then** modal đóng lại và điều hướng/khởi tạo phiên học ngay với cấu hình tương ứng (`source = 'SRS'`, `srsLevels`, `dueOnly`, `deckId`/`roadmapId` nếu có, `mode`).
- **AC3 (Xử lý khi không có từ đến hạn ôn):**
  - **Given** `totalDueCount === 0` nhưng người dùng đã có từ trong `user_word_progress` (hoặc chưa có từ nào).
  - **When** mở `SrsReviewModal`.
  - **Then** giao diện hiển thị thông báo tích cực ("Bạn đã hoàn thành hết từ đến hạn hôm nay!"), vô hiệu hóa nút ôn các từ đến hạn, đồng thời cho phép người học chuyển sang ôn sớm theo cấp độ cụ thể (`dueOnly = false`) hoặc dẫn sang `/decks` / `/roadmaps` để học từ mới.

---

### SRS_PRACTICE-04: Khởi tạo phiên luyện tập & lọc danh sách từ linh hoạt (`POST /api/v1/practice/sessions/start`)
**User Story:** Là người học cá nhân, tôi muốn tùy chỉnh nguồn từ, trạng thái thuộc/chưa thuộc, số lượng từ và thứ tự xuất hiện trước khi bắt đầu phiên học, để mỗi buổi luyện tập phù hợp chính xác với quỹ thời gian và mục tiêu của mình.

**Acceptance Criteria:**
- **AC1 (Khởi tạo phiên học thành công với đầy đủ bộ lọc):**
  - **Given** người dùng đã đăng nhập và gửi `POST /api/v1/practice/sessions/start` với `{ mode, deckId?, roadmapId?, srsOnly?, srsLevels?, statusFilter, limit, order, direction? }`.
  - **When** tập từ lọc ra có ít nhất 1 từ hợp lệ.
  - **Then** Backend tạo bản ghi `practice_sessions` với `status = 'IN_PROGRESS'`, lưu `config_json`, `total_words` bằng số từ thực tế đã chọn, và trả về `201` gồm `{ sessionId, mode, config, totalWords, words }`, trong đó mỗi từ có đủ `wordId`, `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`, `audioUrl`, `imageUrl`, `srsLevel`, `masteryStatus`, và với `mode = 'QUIZ'` kèm sẵn mảng `options` (4 lựa chọn gồm 1 đáp án đúng và 3 phương án nhiễu đã xáo trộn).
- **AC2 (Áp dụng chính xác bộ lọc trạng thái, số lượng & thứ tự):**
  - **Given** bộ từ gồm 40 từ (15 `MASTERED`, 10 `LEARNING`, 15 chưa từng học).
  - **When** người dùng chọn `statusFilter = 'UNLEARNED'`, `limit = 20`, `order = 'SEQUENTIAL'` (hoặc `limit = 'ALL'`, `order = 'RANDOM'`).
  - **Then**
    - `UNLEARNED` lấy từ chưa có `user_word_progress` hoặc `mastery_status IN ('UNLEARNED', 'LEARNING')` với `is_manual_mastered = false`.
    - `MASTERED` chỉ lấy từ có `mastery_status = 'MASTERED'` hoặc `is_manual_mastered = true`.
    - `ALL` lấy toàn bộ từ thuộc nguồn đã chọn.
    - Khi `srsOnly = true` (ôn tập SRS), hệ thống lọc các từ có `user_word_progress` thuộc `srsLevels` (mặc định `0..5`) và `next_review_at <= NOW()` (khi `dueOnly = true`), ưu tiên sắp xếp từ quá hạn lâu nhất trước khi `order = 'SEQUENTIAL'`.
    - Số từ trả về đúng bằng `Math.min(matchedCount, limit)` (hoặc toàn bộ nếu `limit = 'ALL'`, tối đa theo giới hạn an toàn phiên học).
- **AC3 (Sinh đáp án nhiễu hợp lý cho chế độ Quiz & xử lý bộ từ nhỏ):**
  - **Given** `mode = 'QUIZ'` trên một bộ từ chỉ có `2` hoặc `3` từ (ít hơn 4 từ).
  - **When** khởi tạo phiên học.
  - **Then** hệ thống tự bổ sung phương án nhiễu từ các bộ từ khác mà user có quyền xem (ưu tiên cùng lộ trình hoặc kho từ mẫu) sao cho đủ 4 đáp án không trùng nghĩa; nếu toàn hệ thống vẫn có ít hơn 4 từ thì trả về đủ số phương án phân biệt hiện có (tối thiểu 2; nếu tổng hệ thống chỉ có 1 từ thì vẫn trả về câu hỏi hợp lệ không crash).
- **AC4 (Từ chối nguồn không hợp lệ hoặc không có từ phù hợp):**
  - **Given** `deckId` thuộc người dùng khác, `roadmapId` chưa xuất bản, hoặc sau khi áp dụng bộ lọc không có từ nào (`0` từ).
  - **When** gọi `POST /api/v1/practice/sessions/start`.
  - **Then** API trả về `404 Not Found` (nguồn không tồn tại/không có quyền) hoặc `400 Bad Request` với mã `EMPTY_WORD_POOL` ("Không có từ vựng nào phù hợp với bộ lọc đã chọn") và không tạo bản ghi `practice_sessions` rác.

---

### SRS_PRACTICE-05: Trang cấu hình phiên học (`/practice`), State phiên học & Điểm mở rộng chế độ
**User Story:** Là người học truy cập trang Luyện tập trực tiếp hoặc đi từ Bộ từ / Lộ trình / Dashboard, tôi muốn giao diện tự nhận sẵn nguồn học, cho tùy chỉnh nhanh chế độ & bộ lọc rồi bước vào phiên học tập trung, không gián đoạn.

**Acceptance Criteria:**
- **AC1 (Đọc ngữ cảnh từ Query Params liên module):**
  - **Given** người dùng điều hướng từ `VOCAB` (`/practice?deckId=<id>`), `ROADMAPS` (`/practice?roadmapId=<id>&mode=srs` hoặc `/practice?deckId=<id>&roadmapId=<id>`), hoặc `DASHBOARD`.
  - **When** trang `/practice` tải lên.
  - **Then** form cấu hình tự động điền sẵn bộ từ/lộ trình tương ứng; nếu có `mode=srs` thì bật ngay cấu hình Ôn tập SRS (`srsOnly = true`, `dueOnly = true`) hoặc mở sẵn `SrsReviewModal` theo phạm vi đó; người dùng cũng có thể chọn tự do bộ từ cá nhân, lộ trình đã xuất bản hoặc toàn bộ từ SRS ngay trên `/practice`.
- **AC2 (Tùy chỉnh nhanh bộ lọc phiên học trên giao diện):**
  - **Given** người dùng đang ở màn cấu hình trên `/practice`.
  - **When** người dùng chọn Chế độ luyện tập (mặc định hiển thị rõ 3 chế độ của module: **Flashcard `+5 xu`**, **Quiz `+10 xu`**, **Typing `+10 xu`**), Trạng thái (`Chưa thuộc` / `Đã thuộc` / `Tất cả`), Số lượng từ (`10`, `20`, `30`, `Tất cả`), Thứ tự (`Ngẫu nhiên` / `Theo danh sách`), và bấm **"Bắt đầu luyện tập"**.
  - **Then** Frontend gọi `POST /api/v1/practice/sessions/start`, nạp phiên học vào `stores/practice.store.ts`, và chuyển sang giao diện làm bài tập trung có thanh tiến độ (`currentIndex / totalWords`), nút nghe TTS và nút thoát phiên.
- **AC3 (Kiến trúc Mode Registry sẵn sàng cho `PRACTICE_MODES`):**
  - **Given** module `PRACTICE_MODES` cần bổ sung 3 chế độ `LISTENING`, `MATCHING`, `MIXED_ARCADE` vào `/practice`.
  - **When** xem thiết kế đăng ký chế độ tại `components/practice/` và `/practice`.
  - **Then** danh sách chế độ và component render được quản lý qua một registry chuẩn hóa (`mode -> { label, rewardCoins, timerSeconds?, Component }`), cho phép `PRACTICE_MODES` đăng ký thêm 3 chế độ mới mà không phải sửa lại logic lọc phiên, thanh tiến độ hay luồng gọi API của `SRS_PRACTICE`.
- **AC4 (Thoát / bỏ dở phiên học an toàn):**
  - **Given** người dùng đang ở giữa phiên học (`IN_PROGRESS`) và bấm nút **"Thoát phiên"**.
  - **When** người dùng xác nhận trên hộp thoại cảnh báo ("Kết quả phiên chưa hoàn thành sẽ không được tính xu và SRS").
  - **Then** Frontend gọi `POST /api/v1/practice/sessions/:id/abandon` (chuyển `status = 'ABANDONED'`), xóa sạch state trong `practice.store.ts` và quay lại màn cấu hình mà không cộng xu hay làm lệch tiến độ SRS.

---

### SRS_PRACTICE-06: Chế độ luyện tập Flashcard (`+5 xu`) với Lật thẻ, Phím tắt & Ô gõ kiểm tra nhanh
**User Story:** Là người học muốn ghi nhớ chủ động (active recall) với thẻ từ vựng, tôi muốn lật thẻ Flashcard mượt mà, đổi chiều Anh–Việt / Việt–Anh, gõ kiểm tra nhanh nghĩa trước khi lật và thao tác hoàn toàn bằng phím tắt để học nhanh không mỏi tay.

**Acceptance Criteria:**
- **AC1 (Lật thẻ mượt, hiển thị đầy đủ thông tin & đổi chiều `EN→VN` / `VN→EN`):**
  - **Given** người dùng đang trong phiên `FLASHCARD`.
  - **When** thẻ hiện tại được hiển thị và người dùng bấm vào thẻ hoặc nhấn `Space`.
  - **Then** thẻ lật 3D mượt bằng Framer Motion:
    - Ở chiều `EN→VN`: mặt trước hiện `term`, `ipa`, `partOfSpeech`, nút loa TTS; mặt sau hiện `meaning`, `exampleEn`, `exampleVi`, ảnh minh họa (nếu có) và cấp độ SRS hiện tại.
    - Ở chiều `VN→EN`: mặt trước hiện `meaning`, `partOfSpeech`; mặt sau hiện `term`, `ipa`, `exampleEn`, `exampleVi` và nút loa TTS.
    - Người dùng có thể bật/tắt đổi chiều ngay trên thanh công cụ phiên học.
- **AC2 (Ô gõ kiểm tra nghĩa / từ nhanh trước khi lật):**
  - **Given** thẻ đang ở mặt trước và người dùng bật/sử dụng ô gõ kiểm tra nhanh.
  - **When** người dùng gõ câu trả lời và nhấn `Enter`.
  - **Then** hệ thống so sánh chuẩn hóa (bỏ khoảng trắng thừa, không phân biệt hoa/thường) với đáp án mặt sau, hiển thị phản hồi tức thì ("Khớp chính xác" / "Chưa khớp — xem đáp án") và tự lật mặt sau để người dùng đối chiếu rồi tự chọn **"Đã nhớ"** hoặc **"Quên / Học lại"**.
- **AC3 (Hỗ trợ đầy đủ bộ phím tắt mà không xung đột khi đang gõ chữ):**
  - **Given** người dùng đang ở phiên `FLASHCARD`.
  - **When** nhấn các phím tắt khi **không** focus trong ô nhập liệu:
    - `Space`: lật mặt trước / mặt sau của thẻ.
    - `Ctrl + →`: đánh dấu **Đã nhớ** (`isCorrect = true`) và sang thẻ tiếp theo (hoặc chuyển tới thẻ kế).
    - `Ctrl + ←`: đánh dấu **Quên / Cần ôn lại** (`isCorrect = false`) và sang thẻ tiếp theo (hoặc xem lại thẻ trước khi đang xem lại).
    - `Ctrl + S`: phát âm thanh TTS của từ hiện tại (chặn hành vi "Lưu trang" mặc định của trình duyệt bằng `preventDefault()`).
  - **Then** thao tác thực thi tức thì, ghi nhận đúng `isCorrect` và `responseTimeMs` cho từng thẻ, và khi con trỏ đang nằm trong ô gõ kiểm tra nhanh thì `Space` vẫn gõ dấu cách bình thường thay vì lật thẻ.
- **AC4 (Hoàn tất toàn bộ thẻ trong phiên):**
  - **Given** người dùng đánh giá xong thẻ cuối cùng (`index === totalWords - 1`).
  - **When** chọn **"Đã nhớ"** hoặc **"Quên"**.
  - **Then** hệ thống tự động gọi `POST /api/v1/practice/sessions/:id/finish` với đầy đủ kết quả của tất cả các thẻ trong phiên.

---

### SRS_PRACTICE-07: Chế độ luyện tập Quiz / Trắc nghiệm 4 đáp án (`+10 xu`, 30 giây/câu)
**User Story:** Là người học muốn kiểm tra phản xạ nhận diện nghĩa từ vựng dưới áp lực thời gian, tôi muốn làm bài trắc nghiệm 4 đáp án với đồng hồ đếm ngược 30 giây cho mỗi câu và nhận phản hồi đúng/sai ngay lập tức.

**Acceptance Criteria:**
- **AC1 (Hiển thị câu hỏi 4 đáp án & đồng hồ đếm ngược 30 giây):**
  - **Given** người dùng đang trong phiên `QUIZ`.
  - **When** câu hỏi mới xuất hiện.
  - **Then** màn hình hiển thị đề bài (`term`, `ipa`, `partOfSpeech`, nút nghe phát âm TTS — hoặc `meaning` khi đổi chiều), 4 nút đáp án đánh số `1–4` đã xáo trộn, và thanh/đồng hồ đếm ngược bắt đầu từ **30 giây** (đổi màu cảnh báo khi còn `<= 5 giây`).
- **AC2 (Chấm điểm tức thì & ghi nhận câu trả lời):**
  - **Given** câu hỏi đang mở trong thời hạn 30 giây.
  - **When** người dùng bấm chọn 1 trong 4 đáp án (hoặc nhấn phím `1`, `2`, `3`, `4`).
  - **Then** đồng hồ dừng ngay, khóa các nút chọn để tránh bấm đúp, tô xanh đáp án đúng (và tô đỏ đáp án người dùng chọn nếu sai), hiển thị câu ví dụ/IPA củng cố, ghi nhận `{ wordId, isCorrect, userAnswer, responseTimeMs }`, và cho phép chuyển sang câu tiếp theo (bấm **"Tiếp tục"** / nhấn `Enter` hoặc tự chuyển sau độ trễ ngắn tùy chọn).
- **AC3 (Xử lý hết giờ 30 giây):**
  - **Given** đồng hồ đếm ngược về `0` mà người dùng chưa chọn đáp án nào.
  - **When** hết 30 giây.
  - **Then** hệ thống tự khóa câu hỏi, tô sáng đáp án đúng kèm thông báo **"Hết thời gian!"**, ghi nhận `{ wordId, isCorrect: false, userAnswer: null, responseTimeMs: 30000 }`, và cho chuyển sang câu tiếp theo.

---

### SRS_PRACTICE-08: Chế độ luyện tập Typing / Gõ từ vựng (`+10 xu`, 30 giây/câu)
**User Story:** Là người học muốn luyện nhớ chính tả chính xác của từ tiếng Anh, tôi muốn nhìn nghĩa tiếng Việt cùng gợi ý và gõ lại đúng từ tiếng Anh trong 30 giây, để đảm bảo tôi viết đúng từ chứ không chỉ nhận mặt chữ.

**Acceptance Criteria:**
- **AC1 (Hiển thị nghĩa, gợi ý & đồng hồ đếm ngược 30 giây):**
  - **Given** người dùng đang trong phiên `TYPING`.
  - **When** câu hỏi mới xuất hiện.
  - **Then** màn hình hiển thị nghĩa tiếng Việt (`meaning`), từ loại (`partOfSpeech`), câu ví dụ tiếng Anh đã che từ đích bằng dấu gạch dưới `_____` (nếu có `exampleEn`), nút **Gợi ý** (hé lộ chữ cái đầu + số ký tự, VD: `r _ _ _ _ _ _ _ _ (9 ký tự)`), ô nhập từ tiếng Anh được auto-focus, và đồng hồ đếm ngược **30 giây**.
- **AC2 (Chấm chính tả thông minh & phản hồi ngay):**
  - **Given** người dùng nhập câu trả lời và bấm **"Kiểm tra"** (hoặc nhấn `Enter`) trong thời hạn 30 giây.
  - **When** hệ thống so sánh `normalize(userAnswer)` với `normalize(word.term)` (cắt khoảng trắng đầu/cuối, gộp nhiều khoảng trắng liên tiếp thành 1, không phân biệt chữ hoa/chữ thường).
  - **Then** đồng hồ dừng, hiển thị kết quả Đúng / Sai rõ ràng kèm đáp án chuẩn (`term`, `ipa`, `exampleEn`), phát âm TTS hỗ trợ ghi nhớ, và ghi nhận `{ wordId, isCorrect, userAnswer, responseTimeMs }`.
- **AC3 (Hết giờ 30 giây hoặc bấm "Bỏ qua / Xem đáp án"):**
  - **Given** đồng hồ về `0` hoặc người dùng bấm **"Bỏ qua"**.
  - **When** sự kiện xảy ra.
  - **Then** hệ thống đánh dấu `{ wordId, isCorrect: false, userAnswer: input hiện tại hoặc null, responseTimeMs }`, hiện đáp án chuẩn + IPA để người dùng học lại và cho phép sang câu tiếp theo.

---

### SRS_PRACTICE-09: Kết thúc phiên học nguyên tử, cập nhật SRS & tích hợp Gamification (`POST /api/v1/practice/sessions/:id/finish`)
**User Story:** Là người học vừa hoàn thành xong một phiên luyện tập, tôi muốn toàn bộ kết quả từng từ, cấp độ SRS mới, xu thưởng và chuỗi ngày học (Streak) được lưu an toàn và trả về đồng thời ngay khi kết thúc phiên, để dữ liệu học tập luôn nhất quán tuyệt đối.

**Acceptance Criteria:**
- **AC1 (Cập nhật nguyên tử `practice_sessions`, `practice_session_items`, `user_word_progress`):**
  - **Given** tồn tại phiên học `:id` thuộc `currentUser` có `status = 'IN_PROGRESS'` và client gửi danh sách `items` (`wordId`, `isCorrect`, `userAnswer?`, `responseTimeMs?`) kèm `durationSeconds`.
  - **When** gửi `POST /api/v1/practice/sessions/:id/finish`.
  - **Then** trong **1 MySQL `InnoDB` Transaction**:
    1. Kiểm tra mọi `wordId` hợp lệ và thuộc quyền truy cập; tính `prevSrsLevel`, `newSrsLevel`, `masteryStatus`, `nextReviewAt` theo thuật toán SRS (`SRS_PRACTICE-01`).
    2. Lưu toàn bộ bản ghi vào `practice_session_items`.
    3. Upsert từng bản ghi `user_word_progress` của `(currentUser, wordId)`.
    4. Cập nhật `practice_sessions` với `status = 'COMPLETED'`, `total_words`, `correct_words`, `accuracy_pct` (`Math.round((correctWords / totalWords) * 1000) / 10`), `duration_seconds`, `finished_at = NOW()`.
- **AC2 (Phát sự kiện `practice.completed` đồng bộ tới `GAMIFICATION` & lưu `coins_earned`):**
  - **Given** transaction lưu kết quả phiên học vừa commit thành công với `totalWords > 0`.
  - **When** `PracticeService` gọi `eventEmitter.emitAsync(PRACTICE_COMPLETED_EVENT, payload)` với `baseCoins` chuẩn theo chế độ (`FLASHCARD: 5`, `QUIZ: 10`, `TYPING: 10`, `MATCHING: 10`, `LISTENING: 15`, `MIXED_ARCADE: 20`).
  - **Then** `PracticeService` nhận kết quả thưởng từ listener của `GAMIFICATION` (`coinsEarned`, `streakBonusCoins`, `newCoinBalance`, `currentStreak`, `longestStreak`), cập nhật `practice_sessions.coins_earned = coinsEarned`, và trả về `200` gồm đầy đủ thông tin phiên học, chi tiết biến động SRS từng từ (`levelUps`, `levelDowns`, `items`) cùng `rewards`. (Nếu chạy kiểm thử độc lập khi chưa gắn listener Gamification, API vẫn trả thành công với `rewards` mặc định an toàn mà không lỗi 500.)
- **AC3 (Chống nộp trùng phiên đã kết thúc & bảo vệ quyền sở hữu):**
  - **Given** phiên học `:id` đã có `status = 'COMPLETED'` hoặc `'ABANDONED'`, hoặc thuộc người dùng khác, hoặc mảng `items` rỗng.
  - **When** gọi `POST /api/v1/practice/sessions/:id/finish`.
  - **Then** API trả về tương ứng `409 Conflict` (`SESSION_ALREADY_FINISHED`), `404 Not Found`, hoặc `400 Bad Request` (`VALIDATION_ERROR`), tuyệt đối không cập nhật SRS hay cộng xu lần thứ hai.

---

### SRS_PRACTICE-10: Màn hình kết quả sau phiên học & Lịch sử các phiên luyện tập (`GET /api/v1/practice/history`)
**User Story:** Là người học cá nhân, tôi muốn xem bảng tổng kết kết quả ngay sau mỗi phiên học và tra cứu lại lịch sử các phiên luyện tập gần đây (độ chính xác, thời lượng, số từ, xu thưởng), để đánh giá sự tiến bộ và ôn lại ngay các từ vừa làm sai.

**Acceptance Criteria:**
- **AC1 (Hiển thị kết quả tổng kết ngay sau khi hoàn thành phiên):**
  - **Given** API `POST /api/v1/practice/sessions/:id/finish` trả về `200`.
  - **When** phiên học kết thúc trên `/practice`.
  - **Then** giao diện hiển thị màn hình kết quả rõ ràng gồm: số câu đúng / tổng số từ, độ chính xác `%`, thời gian học (`mm:ss`), số xu nhận được (gồm thưởng chế độ + thưởng mốc Streak nếu có), chuỗi Streak hiện tại, danh sách từ vừa lên cấp / hạ về `Lv0`, nút **"Ôn lại các từ sai"** (khi có ít nhất 1 từ sai) và nút **"Luyện tập phiên mới"**.
- **AC2 (Xem lịch sử các phiên luyện tập có phân trang & bộ lọc):**
  - **Given** người dùng đã hoàn thành nhiều phiên học ở các chế độ khác nhau.
  - **When** gọi `GET /api/v1/practice/history?page=1&limit=10` (hỗ trợ lọc tùy chọn `mode`, `deckId`, `roadmapId`, `status`).
  - **Then** API trả về `200` theo chuẩn `{ success: true, data: [...], meta: { page, limit, total, totalPages } }`, sắp xếp mới nhất trước (`started_at DESC`), mỗi phần tử gồm `id`, `mode`, `deckId`, `deckTitle`, `roadmapId`, `roadmapTitle`, `totalWords`, `correctWords`, `accuracyPct`, `durationSeconds`, `coinsEarned`, `status`, `startedAt`, `finishedAt`.
- **AC3 (Hiển thị khu vực Lịch sử trên `/practice` & cô lập dữ liệu):**
  - **Given** người dùng mở tab/mục **"Lịch sử luyện tập"** trên `/practice`.
  - **When** dữ liệu tải xong (hoặc chưa có phiên nào).
  - **Then** danh sách chỉ chứa lịch sử của tài khoản đang đăng nhập, hiển thị rõ chế độ học, nguồn từ, điểm chính xác, xu thưởng và thời gian; khi chưa có lịch sử thì hiển thị trạng thái rỗng kèm nút bắt đầu phiên đầu tiên.

---

### SRS_PRACTICE-11: Kiểu dữ liệu dùng chung (`@vocab/shared`), Hooks & Đồng bộ Cache liên module
**User Story:** Là người học chuyển đổi liên tục giữa Luyện tập, Bộ từ, Lộ trình và Trang chủ, tôi muốn ngay sau khi hoàn thành một phiên học thì tiến độ bộ từ, số từ đến hạn SRS, số xu và chuỗi Streak trên toàn ứng dụng tự động cập nhật đồng bộ không cần tải lại trang.

**Acceptance Criteria:**
- **AC1 (Xuất đầy đủ hợp đồng kiểu dữ liệu tại `@vocab/shared`):**
  - **Given** cả Frontend, Backend và module `PRACTICE_MODES` cùng dùng chung kiểu dữ liệu luyện tập.
  - **When** kiểm tra `website/packages/shared/src/modules/practice.types.ts` (được re-export qua `@vocab/shared`).
  - **Then** định nghĩa đầy đủ enum/type cho cả 6 `PracticeMode`, `PracticeSessionStatus`, `PracticeFilterStatus`, `PracticeOrder`, `PracticeDirection`, `SrsLevel` (`0..5`), `SrsSummaryResponse`, `StartPracticeSessionRequest/Response`, `FinishPracticeSessionRequest/Response`, `PracticeHistoryItem` và `SRS_INTERVAL_DAYS` / `PRACTICE_BASE_COINS`.
- **AC2 (Cung cấp Hooks chuẩn hóa & tự động làm mới cache sau phiên học):**
  - **Given** người dùng vừa gọi thành công `useFinishPracticeSession` trên `/practice`.
  - **When** mutation `finish` hoàn tất.
  - **Then** hook tự động invalidate các TanStack Query keys liên quan (`['srs']`, `['practice', 'history']`, `['decks']`, `['words']`, `['roadmaps']`, `['gamification', 'dashboard']`, `['gamification', 'heatmap']`, `['auth', 'me']`) và đồng bộ `coinBalance`, `currentStreak` vào `auth.store` để thanh Header, `/home`, `/roadmaps` và `/decks` hiển thị ngay dữ liệu mới nhất.

---

## 3. Business Rules & Giới hạn

1. **Bảng chu kỳ SRS chuẩn (`Lv0 – Lv5`):**
   - `Lv0`: **0 ngày** (mới học hoặc vừa trả lời sai → `next_review_at = NOW()`, ôn lại ngay).
   - `Lv1`: **+1 ngày** (`LEARNING`).
   - `Lv2`: **+3 ngày** (`LEARNING`).
   - `Lv3`: **+7 ngày** (`LEARNING`).
   - `Lv4`: **+14 ngày** (`LEARNING`).
   - `Lv5`: **+30 ngày** (`MASTERED` — tự động chuyển trạng thái đã thuộc vững).
   - Trả lời đúng: `newLevel = Math.min(prevLevel + 1, 5)`. Trả lời sai: `newLevel = 0`, `is_manual_mastered = false`, `mastery_status = 'LEARNING'`, `next_review_at = NOW()`.
   - Truy vấn SRS đến hạn sử dụng điều kiện `next_review_at IS NOT NULL AND next_review_at <= NOW()` tận dụng **Composite Index `(user_id, next_review_at, srs_level)`** trên bảng `user_word_progress`.
2. **Quy ước thưởng Xu cơ bản (`baseCoins`) phát qua `practice.completed`:**
   - `FLASHCARD`: **+5 xu**
   - `QUIZ`: **+10 xu**
   - `TYPING`: **+10 xu**
   - `MATCHING`: **+10 xu** *(chuẩn bị sẵn cho `PRACTICE_MODES`)*
   - `LISTENING`: **+15 xu** *(chuẩn bị sẵn cho `PRACTICE_MODES`)*
   - `MIXED_ARCADE`: **+20 xu** *(chuẩn bị sẵn cho `PRACTICE_MODES`)*
   - Phiên học bị bỏ dở (`ABANDONED`) hoặc rỗng (`0` từ) **không** phát `practice.completed`, **không** cộng xu và **không** thay đổi `user_word_progress`.
3. **Quy tắc Bộ lọc & Giới hạn an toàn phiên học:**
   - Lọc trạng thái (`statusFilter`): `UNLEARNED` (chưa có `user_word_progress` hoặc `mastery_status IN ('UNLEARNED', 'LEARNING')` với `is_manual_mastered = false`), `MASTERED` (`mastery_status = 'MASTERED'` hoặc `is_manual_mastered = true`), `ALL` (tất cả).
   - Tùy chọn số lượng từ trên UI: `10`, `20`, `30`, `ALL`. Để đảm bảo hiệu năng giao diện và transaction MySQL ổn định, khi chọn `ALL` hệ thống giới hạn an toàn tối đa **200 từ/phiên** (nếu nguồn có nhiều hơn 200 từ sẽ lấy 200 từ ưu tiên nhất và hiển thị ghi chú rõ ràng).
   - Thứ tự (`order`): `RANDOM` (xáo trộn ngẫu nhiên bằng Fisher-Yates) hoặc `SEQUENTIAL` (theo `sort_order ASC, id ASC` với Deck/Roadmap; hoặc `next_review_at ASC, srs_level ASC` với phiên Ôn tập SRS).
   - Thời gian đếm ngược chuẩn cho mỗi câu ở `QUIZ` và `TYPING`: **30 giây** (`30.000 ms`).
   - Chuẩn hóa chấm điểm `TYPING` và ô kiểm tra nhanh `FLASHCARD`: `input.trim().replace(/\s+/g, ' ').toLowerCase()`.
4. **Tính toàn vẹn dữ liệu & Bảo mật:**
   - Toàn bộ endpoint `/api/v1/srs/*` và `/api/v1/practice/*` bắt buộc đi qua `JwtAuthGuard`; `userId` luôn lấy từ `@CurrentUser()`.
   - Người dùng chỉ được khởi tạo phiên học trên bộ từ cá nhân của chính mình (`user_id = currentUser.id`), bộ từ hệ thống (`is_system = true`) hoặc lộ trình đã xuất bản (`is_published = true`).
   - Người dùng chỉ được nộp kết quả (`finish`), hủy (`abandon`) và xem lịch sử (`history`) trên các `practice_sessions` có `user_id = currentUser.id`.
   - `durationSeconds` tối thiểu `0`, tối đa `86400` (24 giờ); `responseTimeMs` tối thiểu `0`, tối đa `600000` (10 phút); `userAnswer` tối đa `500` ký tự khớp cột `VARCHAR(500)`.
   - Phân trang `GET /api/v1/practice/history`: `page >= 1` (mặc định `1`), `limit` trong `[1, 50]` (mặc định `10`).
5. **Không giới hạn lượt luyện tập & Không thương mại hóa:**
   - Người dùng cá nhân được luyện tập và ôn SRS không giới hạn số phiên mỗi ngày trên 100% bộ từ cá nhân lẫn lộ trình hệ thống; không có thanh năng lượng (hearts/stamina), Paywall hay giới hạn VIP/PRO.

---

## 4. Ngoài phạm vi (Out of Scope)

- **3 Chế độ luyện tập nâng cao & Tổng kết mở rộng:** Logic/UI riêng cho **Listening (Nghe viết)**, **Matching (Ghép cặp)**, **Mixed & Arcade (HTML5 Canvas mini-game)** và màn tổng kết phiên học nâng cao (thuộc module **PRACTICE_MODES** — `SRS_PRACTICE` chỉ xây dựng API phiên học nền tảng, hỗ trợ sẵn 6 enum `mode` trong API/DB và điểm đăng ký mode registry trên `/practice`).
- **Xử lý sổ cái Xu, Streak, Heatmap & Cửa hàng:** Cộng trừ `coin_balance`, ghi `coin_transactions`, tính thưởng mốc Streak 7/14/30 ngày, cập nhật `daily_activity_logs` (thuộc module **GAMIFICATION** — `SRS_PRACTICE` chỉ phát sự kiện `practice.completed` và nhận lại kết quả trả về).
- **Quản lý CRUD Thư mục / Bộ từ / Từ vựng & Dịch vụ sinh audio TTS:** Tạo/sửa/xóa từ, đánh dấu thuộc thủ công tại bảng từ và dịch vụ Backend `msedge-tts` (thuộc module **VOCAB** — `SRS_PRACTICE` chỉ sử dụng `tts-player` có sẵn để phát âm trong lúc học).
- **Lắp ghép giao diện Trang chủ `/home`:** Đặt nút mở nhanh `SrsReviewModal` và thống kê lên bố cục `/home` (thuộc module **DASHBOARD** — `SRS_PRACTICE` cung cấp component `SrsReviewModal` và hook `useSrsSummary` độc lập).
- **Thuật toán SRS dạng FSRS/SM-2 nâng cao có hệ số Ease Factor tùy biến:** Phiên bản cá nhân sử dụng đúng mô hình 6 cấp độ cố định `Lv0–Lv5` theo đặc tả hệ thống để đơn giản, trực quan và dễ hiểu cho người học.

---

## 5. Giả định

1. **Bổ sung endpoint `POST /api/v1/practice/sessions/:id/abandon` bên cạnh 4 endpoint cốt lõi trong `docs/04-api-design.md`:** Bảng `practice_sessions` có sẵn trạng thái `ABANDONED` (`IN_PROGRESS | COMPLETED | ABANDONED`), nên bổ sung endpoint gọn nhẹ để đánh dấu phiên bỏ dở sạch sẽ khi người học thoát giữa chừng (không tính xu, không cập nhật SRS).
2. **Mở rộng `POST /api/v1/practice/sessions/start` hỗ trợ `wordIds` tùy chọn cho nút "Ôn lại các từ sai":** Khi người học bấm "Ôn lại các từ sai" ngay từ màn hình kết quả, Frontend có thể truyền danh sách `wordIds` (tối đa 200 ID thuộc quyền xem của user) để bắt đầu phiên học mới chỉ tập trung vào đúng những từ vừa sai.
3. **Thống nhất cách đếm `totalDueCount` và từ chưa từng học:** Các từ chưa có bản ghi trong `user_word_progress` là từ **chưa học (`UNLEARNED`)**, chưa bước vào chu trình SRS nên không tính vào `totalDueCount` của `GET /api/v1/srs/summary`; chỉ các từ đã có bản ghi `user_word_progress` với `next_review_at <= NOW()` mới được tính là đến hạn ôn (nhất quán 100% với `ROADMAPS` và `VOCAB`).
4. **Trạng thái `mastery_status` khi trả lời sai về `Lv0`:** Khi một từ đã từng học bị trả lời sai và hạ về `srs_level = 0`, hệ thống đặt `mastery_status = 'LEARNING'` và `is_manual_mastered = false`, `next_review_at = NOW()`. Cách đặt này vừa đảm bảo từ vẫn xuất hiện trong nhóm lọc "Chưa thuộc" (`UNLEARNED` trên bảng từ và bộ lọc phiên học), vừa phân biệt được với từ chưa từng đụng tới lần nào trên thống kê `ROADMAPS` và `GAMIFICATION`.
5. **Chiến lược Fallback khi `GAMIFICATION` chưa gắn listener (kiểm thử độc lập):** Vì `SRS_PRACTICE` và `GAMIFICATION` được phát triển song song, khi `eventEmitter.emitAsync('practice.completed', payload)` trả về mảng rỗng (chưa có listener nào xử lý), `PracticeService` không ném lỗi mà trả về `rewards` mặc định (`coinsEarned = baseCoins` hoặc `0` tùy cờ cấu hình; mặc định `coinsEarned = 0` trong `practice_sessions` cho tới khi `GAMIFICATION` chạy thật để tránh lệch số dư với bảng `coin_transactions`).
6. **Quy ước hành vi phím tắt `Ctrl+←/→` trong Flashcard:** `docs/02-modules-breakdown.md` liệt kê bộ phím tắt `Space`, `Ctrl+←/→`, `Ctrl+S` mà chưa mô tả chi tiết từng phím; chốt quy ước trực quan cho người học bàn phím: `Space` = lật thẻ, `Ctrl+→` = đánh dấu **Đã nhớ** & chuyển thẻ kế, `Ctrl+←` = đánh dấu **Quên / Học lại** & chuyển thẻ kế, `Ctrl+S` = phát âm TTS của từ hiện tại (chặn hộp thoại Save của trình duyệt). Mọi phím tắt đều hiển thị nhãn chú thích nhỏ ngay dưới thẻ Flashcard.
7. **Giới hạn 200 từ/phiên khi chọn số lượng `Tất cả` (`ALL`):** Dù kho từ vựng cá nhân không giới hạn tổng số từ, một phiên luyện tập đơn lẻ được chặn trần an toàn ở `200` từ để giữ trải nghiệm tập trung, tránh tràn bộ nhớ trình duyệt và giữ transaction MySQL nhanh dưới 500ms; người học có thể bắt đầu phiên tiếp theo ngay sau đó không giới hạn số phiên.

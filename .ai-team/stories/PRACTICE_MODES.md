# User Stories — Module PRACTICE_MODES (3 Chế độ Listening, Matching, Mixed/Arcade Canvas & Tổng kết Phiên học)

## 1. Tóm tắt phạm vi module

Module **PRACTICE_MODES** mở rộng trực tiếp trên nền tảng vòng đời phiên học và thuật toán SRS của `SRS_PRACTICE` để hoàn thiện trọn vẹn **6 chế độ luyện tập** của **Personal Vocabulary App** và nâng cấp trải nghiệm **Tổng kết phiên học**:

- **Logic & dữ liệu Backend bổ sung cho 3 chế độ (`apps/api/src/modules/practice/modes/`, `packages/shared/src/modules/practice.types.ts`):** Cung cấp lớp xử lý chuyên biệt theo chế độ (mode strategy/helper) cho `LISTENING`, `MATCHING` và `MIXED_ARCADE` (sinh payload trò chơi như cụm ghép cặp, biến thể trộn chế độ, mảnh ghép câu từ `exampleEn`, cấu hình Arcade; chuẩn hóa đánh giá câu trả lời và mở rộng metadata thống kê phiên) mà vẫn dùng trọn luồng `POST /practice/sessions/start`, `POST /practice/sessions/:id/finish` và giao thức sự kiện `practice.completed` của `SRS_PRACTICE`.
- **Đăng ký 3 chế độ vào `/practice` & `SrsReviewModal`:** Cắm 3 chế độ mới vào mode registry để người học chọn đủ cả 6 chế độ (**Flashcard `+5 xu`**, **Quiz `+10 xu`**, **Typing `+10 xu`**, **Matching `+10 xu`**, **Listening `+15 xu`**, **Mixed/Arcade `+20 xu`**) từ mọi nguồn từ (Bộ từ cá nhân, Lộ trình, Ôn tập SRS).
- **3 Chế độ luyện tập nâng cao (`apps/web/src/components/practice/`):**
  1. **Listening / Nghe viết (`+15 xu`, 30s/câu):** Tự động phát âm TTS chuẩn (kèm tốc độ chậm `0.75x`, nghe lại bằng phím tắt, fallback Web Speech API) và gõ từ trong 30 giây.
  2. **Matching / Ghép cặp (`+10 xu`):** Nối cặp từ tiếng Anh với nghĩa tiếng Việt theo từng bảng gọn nhẹ, phản hồi animation trực quan và theo dõi chính xác từ ghép nhầm cho SRS.
  3. **Đặc biệt — Mixed & Arcade Canvas (`+20 xu`):** Gồm 2 phân nhánh ngay trong cấu hình chế độ `MIXED_ARCADE`: **Trộn chế độ + Ghép câu ngữ cảnh (Mixed)** và **Mini-game HTML5 Canvas (Arcade)** bắn/hứng từ vựng 60fps.
- **Màn hình Tổng kết phiên học nâng cao (Session Summary):** Component tổng kết dùng chung cho toàn bộ 6 chế độ, hiển thị độ chính xác, thời lượng, xu thưởng & Streak, biến động cấp độ SRS (`Lv0–Lv5`), bảng xem lại từng câu kèm phát âm TTS và các thao tác ôn lại từ sai / đổi chế độ ngay lập tức.

---

## 2. Danh sách User Stories & Acceptance Criteria

### PRACTICE_MODES-01: Chiến lược dữ liệu & chấm điểm Backend cho 3 chế độ mới (`practice/modes/` & `@vocab/shared`)
**User Story:** Là người học sử dụng bất kỳ chế độ nâng cao nào (Listening, Matching, Mixed/Arcade), tôi muốn máy chủ chuẩn bị sẵn cấu trúc đề thi/trò chơi hợp lệ và đồng bộ kết quả chính xác về SRS và lịch sử phiên học, để trải nghiệm mượt mà và dữ liệu học tập nhất quán giữa mọi chế độ.

**Acceptance Criteria:**
- **AC1 (Chuẩn bị payload chuyên biệt khi gọi `POST /api/v1/practice/sessions/start`):**
  - **Given** người dùng đã đăng nhập và gửi `POST /api/v1/practice/sessions/start` với `mode` là `'LISTENING'`, `'MATCHING'`, hoặc `'MIXED_ARCADE'` (tùy chọn `config.arcadeVariant`: `'MIXED'` | `'ARCADE'`).
  - **When** chiến lược chế độ trong `apps/api/src/modules/practice/modes/` xây dựng dữ liệu phiên từ danh sách từ đã lọc.
  - **Then** API trả về `201` theo hợp đồng `StartPracticeSessionResponse` kèm `modePayload` tương ứng:
    - Với `LISTENING`: cung cấp `wordId`, `audioUrl`, `maskedHint` (chữ cái đầu + số ký tự), `partOfSpeech`, `meaning`, `ipa`, `exampleEn` (chỉ hiển thị nghĩa/đáp án sau khi nộp trên UI) và `timerSeconds = 30`.
    - Với `MATCHING`: chia danh sách từ thành mảng các bảng `boards` (mỗi bảng từ `2` đến `6` cặp; gộp thông minh nếu bảng cuối chỉ còn `1` từ bằng cách cân bằng `4+3` thay vì `6+1`), xáo trộn độc lập cột từ và cột nghĩa.
    - Với `MIXED_ARCADE`: với biến thể `MIXED`, gắn cho từng từ một `subMode` phân bổ luân phiên/ngẫu nhiên (`QUIZ` kèm 4 `options`, `LISTENING`, `TYPING`, `SENTENCE_BUILD` kèm mảng từ câu ví dụ đã xáo trộn `scrambledTokens` nếu có `exampleEn` hợp lệ hoặc `scrambledLetters` nếu không có); với biến thể `ARCADE`, trả về danh sách từ + cấu hình tốc độ/mạng mặc định (`initialLives = 5`, `baseFallSpeed`).
- **AC2 (Xử lý trường hợp biên của bộ từ nhỏ ở `MATCHING` và `MIXED_ARCADE`):**
  - **Given** bộ từ được lọc chỉ có `1` từ (cho `MATCHING`) hoặc các từ không có `exampleEn` (cho `MIXED_ARCADE`).
  - **When** Backend khởi tạo phiên học.
  - **Then** với `MATCHING` chỉ có `1` từ, API trả về `400 Bad Request` mã `INSUFFICIENT_WORDS_FOR_MATCHING` ("Chế độ Ghép cặp cần tối thiểu 2 từ vựng"); với `MIXED_ARCADE`, mọi từ thiếu `exampleEn` tự động chuyển câu `SENTENCE_BUILD` sang `WORD_SCRAMBLE` hoặc một `subMode` hợp lệ khác mà không ném lỗi.
- **AC3 (Tương thích tuyệt đối với `finish`, SRS, Xu & kiểu dùng chung `@vocab/shared`):**
  - **Given** phiên học thuộc một trong 3 chế độ mới hoàn tất và gửi `POST /api/v1/practice/sessions/:id/finish` (kèm tùy chọn `modeMeta` như `arcadeScore`, `maxCombo`, `wrongAttempts`).
  - **When** Backend hoàn tất phiên trong MySQL Transaction và phát `practice.completed`.
  - **Then** `baseCoins` được áp dụng đúng chuẩn (`MATCHING: 10`, `LISTENING: 15`, `MIXED_ARCADE: 20`), SRS cập nhật đúng từng `wordId`, `modeMeta` được lưu gọn vào `practice_sessions.config_json` (nếu có), và mọi kiểu dữ liệu mở rộng đều được xuất rõ ràng từ `packages/shared/src/modules/practice.types.ts`.

---

### PRACTICE_MODES-02: Đăng ký 3 chế độ nâng cao vào trang `/practice` và Modal Ôn tập SRS
**User Story:** Là người học truy cập trang Luyện tập hoặc mở Modal Ôn tập SRS, tôi muốn thấy đầy đủ cả 6 chế độ luyện tập kèm mức thưởng xu, thời gian và mô tả rõ ràng, để chọn ngay cách học phù hợp nhất với từng buổi ôn.

**Acceptance Criteria:**
- **AC1 (Hiển thị đủ 6 chế độ trong Mode Registry trên `/practice` và `SrsReviewModal`):**
  - **Given** người dùng mở trang `/practice` hoặc `SrsReviewModal`.
  - **When** giao diện chọn chế độ được render từ mode registry.
  - **Then** cả 6 chế độ xuất hiện đầy đủ với biểu tượng, nhãn tiếng Việt và huy hiệu xu chính xác: **Flashcard (`+5 xu`)**, **Quiz (`+10 xu`, 30s)**, **Typing (`+10 xu`, 30s)**, **Matching (`+10 xu`)**, **Listening (`+15 xu`, 30s)**, và **Mixed / Arcade (`+20 xu`)**.
- **AC2 (Tùy chọn phân nhánh riêng khi chọn `MIXED_ARCADE` và điều kiện tối thiểu của `MATCHING`):**
  - **Given** người dùng chọn chế độ `MIXED_ARCADE` hoặc `MATCHING` trên màn cấu hình `/practice`.
  - **When** chọn `MIXED_ARCADE`, hoặc chọn `MATCHING` trên nguồn chỉ còn `< 2` từ.
  - **Then** khi chọn `MIXED_ARCADE` hiển thị bộ chọn phân nhánh con gồm **"Trộn chế độ & Ghép câu (Mixed)"** và **"Mini-game Arcade (Canvas)"**; khi chọn `MATCHING` với nguồn `< 2` từ thì hiển thị cảnh báo rõ ràng ngay trên UI trước khi bấm bắt đầu.
- **AC3 (Hỗ trợ truy cập trực tiếp bằng Query Params):**
  - **Given** người dùng mở URL `/practice?deckId=<id>&mode=listening`, `?mode=matching` hoặc `?mode=mixed_arcade` (không phân biệt hoa/thường).
  - **When** trang `/practice` khởi tải.
  - **Then** chế độ tương ứng được chọn sẵn trên màn cấu hình mà không làm mất ngữ cảnh `deckId` / `roadmapId` / `srsOnly`.

---

### PRACTICE_MODES-03: Chế độ Listening / Nghe viết — Phát âm TTS, nghe chậm & đồng hồ 30 giây (`+15 xu`)
**User Story:** Là người học muốn rèn kỹ năng nghe hiểu và nhận diện phát âm tiếng Anh chuẩn, tôi muốn hệ thống tự động đọc từ bằng giọng TTS đã cài đặt, cho phép nghe lại ở tốc độ thường hoặc tốc độ chậm và có đồng hồ đếm ngược 30 giây, để luyện phản xạ nghe–viết thực chiến.

**Acceptance Criteria:**
- **AC1 (Tự động phát âm TTS & tôn trọng cấu hình cá nhân):**
  - **Given** người dùng bắt đầu phiên `LISTENING` và đang ở câu hỏi mới.
  - **When** câu hỏi xuất hiện trên màn hình.
  - **Then** hệ thống tự động phát âm thanh của `term` thông qua `tts-player` (dùng `audioUrl` / giọng & tốc độ cá nhân trong `audio.store`, tự động fallback sang Web Speech API nếu offline/lỗi mạng), đồng thời **ẩn** `term` và `ipa` để người dùng chỉ dựa vào âm thanh để viết; ô nhập từ được auto-focus và đồng hồ đếm ngược bắt đầu từ **30 giây** (chuyển màu cảnh báo khi còn `<= 5 giây`).
- **AC2 (Điều khiển nghe lại, nghe chậm `0.75x`, phím tắt & gợi ý từng bước):**
  - **Given** câu hỏi Listening đang trong thời gian làm bài.
  - **When** người dùng bấm nút **Nghe lại** (hoặc nhấn `Ctrl + S`), bấm nút **Nghe chậm (`0.75x`)**, hoặc bấm nút **Gợi ý**.
  - **Then**:
    - Nút **Nghe lại** / `Ctrl + S` (chặn Save mặc định của trình duyệt) phát lại từ ngay lập tức ở tốc độ đang cài đặt kèm hiệu ứng sóng âm trực quan.
    - Nút **Nghe chậm** phát lại từ với tốc độ `0.75x` (không ghi đè vĩnh viễn cài đặt tốc độ toàn cục của người dùng).
    - Nút **Gợi ý** hiển thị dần khung ký tự + chữ cái đầu (lần 1: `a _ _ _ _ (5 ký tự)` + từ loại; lần 2: hiện thêm nghĩa tiếng Việt `meaning`), không dừng đồng hồ và không tiết lộ toàn bộ từ.
- **AC3 (Xử lý khi trình duyệt chặn Autoplay âm thanh):**
  - **Given** trình duyệt chặn tự động phát audio ở câu đầu tiên do chính sách autoplay.
  - **When** `tts-player` trả về lỗi autoplay bị chặn.
  - **Then** giao diện không crash mà hiển thị nhắc nhẹ **"Bấm để nghe phát âm"** ngay trên nút loa lớn để người dùng kích hoạt phát âm bằng 1 chạm.

---

### PRACTICE_MODES-04: Chế độ Listening / Nghe viết — Chấm chính tả, đối chiếu lỗi & xử lý hết giờ
**User Story:** Là người học vừa nghe và gõ xong một từ tiếng Anh, tôi muốn biết ngay mình viết đúng hay sai từng ký tự, xem đầy đủ phiên âm, nghĩa tiếng Việt và nghe lại từ đó, để sửa lỗi chính tả ngay tại chỗ.

**Acceptance Criteria:**
- **AC1 (Chấm điểm chuẩn hóa & hiển thị phản hồi trực quan):**
  - **Given** người dùng nhập từ vào ô Listening và nhấn `Enter` hoặc bấm **"Kiểm tra"** khi đồng hồ còn `> 0`.
  - **When** hệ thống so sánh `normalize(userAnswer)` với `normalize(word.term)` (cắt khoảng trắng đầu/cuối, gộp khoảng trắng thừa, không phân biệt hoa/thường).
  - **Then** đồng hồ dừng ngay, khóa ô nhập, ghi nhận `{ wordId, isCorrect, userAnswer, responseTimeMs }`, và mở đầy đủ thẻ đáp án gồm `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn` + nút nghe lại TTS; nếu trả lời sai, giao diện đối chiếu rõ chuỗi người dùng đã gõ bên cạnh đáp án đúng (tô nổi bật phần ký tự sai/thiếu) để dễ nhận diện lỗi chính tả.
- **AC2 (Hết giờ 30 giây hoặc bấm "Bỏ qua / Không nghe rõ"):**
  - **Given** đồng hồ đếm ngược về `0` hoặc người dùng bấm nút **"Bỏ qua"**.
  - **When** sự kiện hết giờ hoặc bỏ qua xảy ra.
  - **Then** hệ thống dừng câu hỏi, ghi nhận `{ wordId, isCorrect: false, userAnswer: input hiện tại hoặc null, responseTimeMs: 30000 (hoặc thời gian thực tế khi bỏ qua) }`, hiển thị đáp án chuẩn + phát lại âm thanh 1 lần để củng cố trí nhớ, và bật nút **"Tiếp tục"** (phím `Enter`).
- **AC3 (Hoàn tất câu cuối cùng của phiên Listening):**
  - **Given** người dùng đã hoàn tất và xác nhận tiếp tục ở từ cuối cùng trong phiên.
  - **When** kết thúc câu cuối.
  - **Then** Frontend tự động nộp toàn bộ danh sách kết quả tới `POST /api/v1/practice/sessions/:id/finish` và chuyển sang Màn hình Tổng kết phiên học.

---

### PRACTICE_MODES-05: Chế độ Matching / Ghép cặp — Giao diện nối từ–nghĩa trực quan theo bảng (`+10 xu`)
**User Story:** Là người học muốn ôn nhanh nhiều từ vựng cùng lúc bằng phản xạ nhận diện cặp từ–nghĩa, tôi muốn nối từng từ tiếng Anh với nghĩa tiếng Việt tương ứng trên các bảng gọn gàng có hiệu ứng phản hồi tức thì, để học nhẹ nhàng mà vẫn ghi nhớ hiệu quả.

**Acceptance Criteria:**
- **AC1 (Hiển thị bảng ghép cặp 2 cột xáo trộn độc lập):**
  - **Given** phiên học `MATCHING` đã khởi tạo với một hoặc nhiều bảng (`boards`, mỗi bảng tối đa 6 cặp).
  - **When** một bảng được hiển thị.
  - **Then** cột trái hiển thị các thẻ `term` (kèm nút loa TTS nhỏ để bấm nghe không làm thay đổi trạng thái chọn nếu muốn), cột phải hiển thị các thẻ `meaning` đã xáo trộn khác thứ tự cột trái; thanh tiêu đề hiển thị rõ tiến độ bảng hiện tại (VD: `Bảng 1/4`) và tổng số cặp đã ghép đúng.
- **AC2 (Tương tác chọn & ghép cặp mượt mà bằng chuột, chạm hoặc phím số):**
  - **Given** bảng ghép cặp đang có các thẻ chưa ghép.
  - **When** người dùng chọn 1 thẻ ở cột trái rồi chọn 1 thẻ ở cột phải (hoặc chọn cột phải trước rồi chọn cột trái).
  - **Then**:
    - Nếu chọn 2 thẻ cùng cột: đổi thẻ đang được chọn sang thẻ mới bấm (hoặc bấm lại chính thẻ đó để bỏ chọn).
    - Nếu ghép **đúng cặp** (`left.wordId === right.wordId`): cả 2 thẻ phát sáng xanh lá, có hiệu ứng hoàn thành mượt bằng Framer Motion, chuyển sang trạng thái đã khóa/làm mờ để không chọn lại, và tăng bộ đếm cặp đã ghép.
    - Nếu ghép **sai cặp**: cả 2 thẻ nhấp nháy viền đỏ + rung nhẹ (`shake`, ~400ms), sau đó tự bỏ chọn để người dùng thử lại ngay; đồng thời bộ đếm lỗi `wrongAttempts` tăng `1` và ghi nhận `wordId` của từ ở cột trái (cũng như từ bị ghép nhầm nếu xuất phát từ cột phải) đã có lần ghép sai.
- **AC3 (Khả năng hiển thị tốt trên cả màn hình máy tính và màn hình hẹp):**
  - **Given** người dùng học Matching trên cửa sổ desktop hoặc mobile/tablet.
  - **When** thẻ có nghĩa tiếng Việt dài nhiều dòng.
  - **Then** các thẻ tự động giãn chiều cao hợp lý, không bị cắt mất chữ, không tràn khung và vẫn giữ đủ khoảng cách bấm an toàn trên Light mode và Dark mode.

---

### PRACTICE_MODES-06: Chế độ Matching / Ghép cặp — Chuyển bảng tự động, tính điểm SRS & hoàn tất phiên
**User Story:** Là người học hoàn thành nhiều bảng ghép cặp trong cùng một phiên, tôi muốn hệ thống tự chuyển bảng mượt mà, đo tổng thời gian hoàn thành và đánh giá đúng/sai công bằng cho SRS dựa trên việc tôi có ghép nhầm từ đó hay không, để từ hay nhầm vẫn được SRS nhắc ôn lại.

**Acceptance Criteria:**
- **AC1 (Tự động chuyển bảng tiếp theo khi ghép hết cặp trong bảng hiện tại):**
  - **Given** người dùng vừa ghép đúng cặp cuối cùng của bảng `k` (`k < totalBoards`).
  - **When** hiệu ứng hoàn thành bảng kết thúc (~500ms).
  - **Then** bảng `k + 1` tự động hiện ra với danh sách cặp mới mà không cần bấm tải lại, đồng thời đồng hồ đo thời gian tổng của phiên tiếp tục chạy liên tục.
- **AC2 (Quy tắc xác định `isCorrect` cho SRS của từng từ trong Matching):**
  - **Given** một phiên Matching đã hoàn thành tất cả các bảng.
  - **When** Frontend tổng hợp mảng `items` gửi lên `POST /api/v1/practice/sessions/:id/finish`.
  - **Then** mỗi từ trong phiên tạo đúng **1** bản ghi kết quả:
    - `isCorrect = true` nếu người dùng ghép đúng cặp của từ đó ngay lần đầu (không bị ghép nhầm lần nào).
    - `isCorrect = false` nếu từ đó từng bị ghép nhầm ít nhất `1` lần trong bảng (giúp thuật toán SRS đưa từ dễ nhầm về `Lv0` để ôn kỹ hơn), kèm `userAnswer` lưu nghĩa bị ghép nhầm đầu tiên (nếu sai) và `responseTimeMs` trung bình/thực tế của cặp.
- **AC3 (Nộp kết quả & hiển thị thống kê tốc độ Matching):**
  - **Given** cặp cuối cùng của bảng cuối cùng vừa được ghép đúng.
  - **When** phiên hoàn tất.
  - **Then** đồng hồ tổng dừng lại, hệ thống gọi `POST /api/v1/practice/sessions/:id/finish` kèm `modeMeta = { totalBoards, wrongAttempts }`, nhận `+10 xu` cơ bản (cộng thưởng Streak nếu có) và chuyển sang Màn hình Tổng kết phiên học.

---

### PRACTICE_MODES-07: Chế độ Đặc biệt — Mixed (Trộn ngẫu nhiên các chế độ & Ghép câu ngữ cảnh, `+20 xu`)
**User Story:** Là người học muốn thử thách toàn diện cả đọc, nghe, viết và dùng từ trong ngữ cảnh thay vì lặp lại một dạng câu hỏi đơn điệu, tôi muốn chế độ Mixed tự động trộn ngẫu nhiên nhiều dạng bài khác nhau (bao gồm cả ghép câu ví dụ) trong cùng một phiên học.

**Acceptance Criteria:**
- **AC1 (Luân phiên đa dạng các dạng câu hỏi trong cùng 1 phiên Mixed):**
  - **Given** người dùng khởi tạo phiên `MIXED_ARCADE` với biến thể `MIXED` (có từ `4` từ trở lên).
  - **When** người dùng làm lần lượt các câu hỏi trong phiên.
  - **Then** mỗi câu hỏi hiển thị rõ huy hiệu dạng bài hiện tại (`Trắc nghiệm`, `Nghe viết`, `Gõ từ`, hoặc `Ghép câu`) và vận hành đúng cơ chế tương ứng (Quiz 4 đáp án 30s, Listening 30s kèm TTS, Typing 30s, hoặc Ghép câu); tất cả 4 dạng bài đều xuất hiện phân bổ hợp lý khi phiên đủ từ (không dồn 100% về 1 dạng).
- **AC2 (Cơ chế Ghép câu ngữ cảnh — Sentence Builder & fallback Word Scramble):**
  - **Given** câu hỏi hiện tại trong phiên Mixed có dạng `SENTENCE_BUILD` (từ có `exampleEn` hợp lệ từ `3` đến `15` từ) hoặc `WORD_SCRAMBLE` (từ không có `exampleEn` phù hợp).
  - **When** câu hỏi hiển thị.
  - **Then**:
    - Với `SENTENCE_BUILD`: hiển thị nghĩa tiếng Việt (`exampleVi` hoặc `meaning`) và `term` mục tiêu cần chú ý, cùng các thẻ mảnh từ tiếng Anh đã bị xáo trộn; người dùng bấm chọn từng mảnh (hoặc bấm lại mảnh đã đặt để trả về khay) để lắp thành câu hoàn chỉnh rồi bấm **"Kiểm tra"**.
    - Với `WORD_SCRAMBLE`: hiển thị `meaning` + `partOfSpeech` và các ký tự của `term` đã bị xáo trộn để người dùng sắp xếp lại thành từ đúng.
    - Hệ thống chấm điểm chuẩn hóa (bỏ khoảng trắng thừa, bỏ phân biệt hoa/thường và dấu câu cuối câu đơn giản), hiện câu mẫu chuẩn + phát âm TTS và ghi nhận đúng/sai cho `wordId`.
- **AC3 (Tổng hợp kết quả đồng nhất về SRS & nhận thưởng `+20 xu`):**
  - **Given** người dùng hoàn thành hết mọi câu trong phiên `MIXED`.
  - **When** nộp `POST /api/v1/practice/sessions/:id/finish`.
  - **Then** mọi dạng bài đều ánh xạ thống nhất về mảng `items` (`wordId`, `isCorrect`, `userAnswer`, `responseTimeMs`), cập nhật SRS chính xác và nhận mức thưởng cơ bản `+20 xu` của chế độ `MIXED_ARCADE`.

---

### PRACTICE_MODES-08: Chế độ Đặc biệt — Mini-game HTML5 Canvas Arcade ôn từ vựng (`+20 xu`)
**User Story:** Là người học muốn vừa giải trí vừa tăng tốc độ phản xạ nhớ từ vựng, tôi muốn chơi mini-game Arcade trực tiếp trên HTML5 Canvas nơi các từ rơi xuống và tôi phải gõ đúng từ tiếng Anh để phá mục tiêu trước khi chạm đáy, mà vẫn được tính điểm vào tiến độ SRS và nhận thưởng xu.

**Acceptance Criteria:**
- **AC1 (Vòng lặp game HTML5 Canvas 60fps, hỗ trợ Light/Dark mode & HiDPI):**
  - **Given** người dùng bắt đầu phiên `MIXED_ARCADE` với biến thể `ARCADE`.
  - **When** giao diện Canvas khởi chạy.
  - **Then** HTML5 `<canvas>` tự scale theo `devicePixelRatio` và kích thước khung chứa, vẽ mượt qua `requestAnimationFrame` (dùng `deltaTime` để tốc độ rơi không phụ thuộc tần số quét màn hình), hiển thị HUD rõ ràng gồm **Điểm số (`Score`)**, **Chuỗi Combo (`x2`, `x3`...)**, **Mạng trong màn (`5` tim)**, **Tiến độ từ (`đã xử lý / tổng từ`)**, nút **Tạm dừng (`Pause` / `Esc`)** và nút tắt/bật hiệu ứng âm thanh; màu sắc Canvas đồng bộ tự động theo Light mode / Dark mode của ứng dụng.
- **AC2 (Cơ chế bắn/phá mục tiêu rơi bằng cách gõ từ & phản hồi tức thì):**
  - **Given** trên Canvas đang có 1 đến 3 khối mục tiêu rơi xuống từ trên cao, mỗi khối hiển thị `meaning` (và `partOfSpeech` rút gọn) của một từ trong phiên.
  - **When** người dùng gõ từ tiếng Anh vào thanh nhập mục tiêu ở chân Canvas và nhấn `Enter` (hoặc khớp chính xác khi bấm gửi).
  - **Then**:
    - Nếu chuỗi chuẩn hóa khớp với `term` của một mục tiêu đang rơi trên Canvas: mục tiêu nổ tan với hiệu ứng hạt (particle burst), phát âm TTS ngắn (nếu bật âm thanh), cộng điểm (`+100 * comboMultiplier`), tăng `combo`, và ghi nhận từ đó `isCorrect = true` kèm `responseTimeMs`.
    - Nếu gõ không khớp mục tiêu nào đang trên màn hình: thanh nhập rung nhẹ và reset `combo = 0` (không trừ mạng ngay).
    - Nếu một mục tiêu rơi chạm vạch đáy mà chưa bị phá: hiển thị flash đáp án đúng (`term — meaning`) trong ~1.5 giây để người dùng học lại, trừ `1` mạng trong màn, reset `combo = 0` và ghi nhận từ đó `isCorrect = false`.
- **AC3 (Điều kiện kết thúc màn chơi an toàn, dọn dẹp bộ nhớ & nộp kết quả SRS):**
  - **Given** người dùng đã xử lý hết toàn bộ từ trong phiên **hoặc** mất hết số mạng (`lives === 0`) trong màn chơi.
  - **When** màn chơi kết thúc (hoặc người dùng rời trang/hủy phiên).
  - **Then** vòng lặp `requestAnimationFrame` và các listener sự kiện được hủy sạch (không memory leak); nếu kết thúc tự nhiên (hoàn tất từ hoặc hết mạng sau khi đã có ít nhất `1` từ được đánh giá), Frontend nộp các từ đã xuất hiện về `POST /api/v1/practice/sessions/:id/finish` kèm `modeMeta = { arcadeVariant: 'ARCADE', arcadeScore, maxCombo, livesRemaining }` để cập nhật SRS và nhận thưởng, rồi mở Màn hình Tổng kết phiên học.

---

### PRACTICE_MODES-09: Màn hình Tổng kết phiên học nâng cao (Session Summary) cho toàn bộ 6 chế độ
**User Story:** Là người học vừa hoàn thành một phiên luyện tập ở bất kỳ chế độ nào, tôi muốn xem bảng tổng kết rõ ràng, truyền cảm hứng về độ chính xác, thời gian, xu nhận được, chuỗi Streak và sự thay đổi cấp độ SRS của các từ, để cảm nhận rõ thành quả sau mỗi buổi học.

**Acceptance Criteria:**
- **AC1 (Hiển thị đầy đủ nhóm chỉ số hiệu suất & phần thưởng):**
  - **Given** API `POST /api/v1/practice/sessions/:id/finish` trả về thành công cho bất kỳ chế độ nào trong 6 chế độ.
  - **When** component `PracticeSessionSummary` render.
  - **Then** giao diện hiển thị rõ ràng:
    - Biểu đồ vòng/thanh tỷ lệ độ chính xác (`accuracyPct%`), số câu đúng / tổng số từ (`correctWords / totalWords`), thông điệp khích lệ tương ứng ngưỡng điểm (`>= 90%`, `70–89%`, `< 70%`) và thời gian học định dạng `mm:ss`.
    - Thẻ phần thưởng: tổng Xu nhận được (tách rõ **Xu chế độ** + **Thưởng mốc Streak** nếu `streakBonusCoins > 0`), số dư xu mới và trạng thái chuỗi Streak hiện tại (`currentStreak` ngày).
    - Thẻ chỉ số riêng theo chế độ nếu có (VD: `Điểm Arcade` & `Combo tối đa` cho `ARCADE`; `Số lượt ghép nhầm` cho `MATCHING`).
- **AC2 (Hiển thị tóm tắt biến động cấp độ SRS trực quan):**
  - **Given** response `finish` chứa danh sách kết quả từng từ với `prevSrsLevel` và `newSrsLevel`.
  - **When** `PracticeSessionSummary` tổng hợp biến động SRS.
  - **Then** giao diện hiển thị 3 chỉ số nổi bật: số từ **Lên cấp** (`newSrsLevel > prevSrsLevel`), số từ **Đạt Đã thuộc vững (`Lv5`)** trong phiên này, và số từ **Cần ôn lại (`Lv0`)** (`isCorrect === false`), kèm thẻ chuyển cấp nhỏ dạng `Lv2 → Lv3` hoặc `Lv3 → Lv0` cho từng từ.
- **AC3 (Hoạt động mượt ở cả Light mode, Dark mode & trạng thái kiểm thử độc lập):**
  - **Given** người dùng đang bật Dark mode hoặc chạy ở môi trường chưa gắn thưởng Gamification (`rewards.coinsEarned = 0`).
  - **When** màn Tổng kết hiển thị.
  - **Then** toàn bộ thẻ chỉ số, biểu đồ và huy hiệu đạt độ tương phản tốt, không bị `NaN`, `undefined` hay vỡ bố cục.

---

### PRACTICE_MODES-10: Bảng xem lại từng từ trong Tổng kết & Hành động luyện tiếp tức thì
**User Story:** Là người học muốn rút kinh nghiệm ngay sau phiên học và tối ưu thời gian ôn tập, tôi muốn lọc xem các từ vừa làm sai kèm đáp án chuẩn và nút nghe phát âm ngay trên màn Tổng kết, đồng thời có thể ôn lại ngay nhóm từ sai hoặc đổi sang chế độ khác chỉ với một cú bấm.

**Acceptance Criteria:**
- **AC1 (Bảng xem lại chi tiết từng từ có bộ lọc & nút nghe TTS):**
  - **Given** người dùng đang ở màn hình `PracticeSessionSummary`.
  - **When** người dùng chuyển bộ lọc giữa **"Tất cả"**, **"Trả lời sai (`N`)"** và **"Trả lời đúng (`M`)"**.
  - **Then** danh sách lọc tức thì theo kết quả phiên học; mỗi dòng hiển thị `term`, `ipa`, `meaning`, huy hiệu biến động SRS (`prev → new`), câu trả lời của người dùng (nếu có và khác đáp án đúng) và nút bấm nghe phát âm TTS ngay trên dòng đó.
- **AC2 (Ôn lại ngay các từ vừa làm sai):**
  - **Given** phiên học vừa kết thúc có ít nhất `1` từ trả lời sai (`wrongWordIds.length > 0`).
  - **When** người dùng bấm nút **"Ôn lại N từ sai"**.
  - **Then** hệ thống gọi `POST /api/v1/practice/sessions/start` với chính danh sách `wordIds = wrongWordIds` (nếu đang ở chế độ `MATCHING` mà chỉ sai đúng `1` từ thì tự động gợi ý/chuyển sang `TYPING` hoặc `FLASHCARD` để không vi phạm điều kiện tối thiểu 2 từ của Matching) và bắt đầu phiên ôn mới ngay lập tức.
- **AC3 (Chuyển nhanh sang chế độ khác cùng bộ từ & điều hướng quay lại):**
  - **Given** người dùng vừa hoàn tất phiên học trên một Deck, Roadmap hoặc phiên SRS.
  - **When** người dùng chọn **"Thử chế độ khác"** (dropdown/danh sách các chế độ còn lại) hoặc bấm **"Quay về bộ từ / Lộ trình"** / **"Luyện tập phiên mới"**.
  - **Then** **"Thử chế độ khác"** khởi tạo ngay (hoặc điền sẵn trên màn cấu hình) phiên mới giữ nguyên nguồn từ đã chọn nhưng đổi sang chế độ mới; các nút quay về đưa người dùng về đúng `/decks/[deckId]`, `/roadmap/[slug]` hoặc màn cấu hình `/practice` và xóa sạch state phiên cũ trong `practice.store`.

---

## 3. Business Rules & Giới hạn

1. **Mức thưởng Xu & đồng hồ chuẩn cho 3 chế độ bổ sung (khớp `PROJECT.md`, `SRS_PRACTICE` và `GAMIFICATION`):**
   - `MATCHING`: **+10 xu** cơ bản; không giới hạn thời gian gây thua (dùng đồng hồ đếm xuôi để đo tốc độ hoàn thành).
   - `LISTENING`: **+15 xu** cơ bản; đồng hồ đếm ngược **30 giây/câu** (`30.000 ms`).
   - `MIXED_ARCADE`: **+20 xu** cơ bản (áp dụng cho cả 2 biến thể `MIXED` và `ARCADE`); các câu `Quiz` / `Listening` / `Typing` trong `MIXED` áp dụng **30 giây/câu**, câu `Sentence Build` / `Word Scramble` áp dụng **45 giây/câu** để đủ thời gian sắp xếp nhiều từ.
2. **Quy tắc phân bảng & điều kiện tối thiểu của `MATCHING`:**
   - Yêu cầu tối thiểu **2 từ** trong tập từ đã lọc mới được khởi tạo phiên `MATCHING` (trả mã lỗi `INSUFFICIENT_WORDS_FOR_MATCHING` nếu `< 2`).
   - Kích thước mỗi bảng ghép cặp tối đa **6 cặp** (`MATCHING_BOARD_SIZE = 6`). Nếu tổng số từ chia cho `6` dư `1` (VD: `7` từ, `13` từ), hệ thống tự chia cân bằng 2 bảng cuối thành `4 + 3` (hoặc `5 + 2`) để không bao giờ xuất hiện bảng chỉ có `1` cặp duy nhất.
   - Mỗi từ trong phiên Matching chỉ được chấm `isCorrect = true` khi ghép đúng ngay lần đầu không mắc lỗi; nếu có bất kỳ lần ghép sai nào liên quan tới từ đó, `isCorrect = false` để SRS hạ về `Lv0`.
3. **Quy tắc chấm điểm chuỗi & TTS của `LISTENING` và `MIXED`:**
   - Chuẩn hóa so sánh từ vựng (`LISTENING`, `TYPING`, `ARCADE`, `WORD_SCRAMBLE`): `input.trim().replace(/\s+/g, ' ').toLowerCase()`.
   - Chuẩn hóa so sánh câu (`SENTENCE_BUILD`): cắt khoảng trắng thừa, bỏ phân biệt hoa/thường và bỏ khác biệt dấu chấm/dấu chấm hỏi/dấu chấm than ở cuối câu khi so sánh mảng mảnh từ.
   - Tốc độ phát âm chậm trên nút **Nghe chậm** cố định ở `0.75x`, không ghi đè `tts_speed` đã lưu trong hồ sơ người dùng.
   - Khi thiết bị ngoại tuyến hoặc API Edge TTS lỗi, `tts-player` tự động fallback sang Web Speech API để phiên `LISTENING` không bị gián đoạn.
4. **Quy tắc vận hành Mini-game HTML5 Canvas (`ARCADE`):**
   - Số lượng mục tiêu rơi đồng thời trên màn hình giới hạn trong khoảng `1–3` mục tiêu (tăng dần nhẹ theo tiến độ phiên, nhưng luôn có tốc độ rơi đủ để gõ kịp trên bàn phím phổ thông).
   - Số mạng mặc định mỗi màn là **5 tim** — đây chỉ là cơ chế thắng/thua trong nội bộ một ván mini-game, **không** phải năng lượng hạn chế số lượt chơi trong ngày (người dùng được chơi lại vô hạn lần).
   - Nếu người dùng hết mạng giữa chừng, chỉ những từ **đã xuất hiện** trên Canvas mới được gửi vào mảng `items` của `POST /practice/sessions/:id/finish` (các từ chưa kịp xuất hiện không bị chấm sai oan); nếu hết mạng khi chưa có từ nào được xử lý (`0` từ), phiên không cộng xu và không làm thay đổi SRS.
   - Dữ liệu phiên hoàn thành vẫn tôn trọng trần an toàn **200 từ/phiên** của `SRS_PRACTICE`.
5. **Tính tương thích, bảo mật & không thương mại hóa:**
   - Không tạo bảng CSDL mới ngoài 15 bảng đã chốt trong `PROJECT.md`; toàn bộ metadata mở rộng theo chế độ (điểm Arcade, combo, số lỗi Matching, biến thể Mixed/Arcade) lưu dưới dạng JSON hợp lệ trong cột `practice_sessions.config_json`.
   - Không có Paywall, không khóa chế độ `LISTENING` / `MIXED_ARCADE` cho gói VIP/PRO và không giới hạn số phiên mỗi ngày.

---

## 4. Ngoài phạm vi (Out of Scope)

- **Thuật toán SRS Lv0–Lv5, Modal SRS & 3 chế độ nền tảng:** Logic tính chu kỳ SRS, endpoint `GET /srs/summary`, vòng đời giao dịch DB của `start`/`finish`/`abandon`/`history` và 3 chế độ **Flashcard, Quiz, Typing** (thuộc module **SRS_PRACTICE** — `PRACTICE_MODES` chỉ kế thừa và cắm thêm chiến lược 3 chế độ mới).
- **Dịch vụ sinh/cache audio Edge TTS ở Backend & cài đặt giọng đọc:** Endpoint TTS và trang `/settings` chọn giọng *Aria/Andrew/Sonia/Ryan* (thuộc **VOCAB** và **AUTH** — `PRACTICE_MODES` tiêu thụ sẵn `tts-player` và `audio.store`).
- **Tính toán Sổ cái Xu, Streak, Heatmap & Cửa hàng:** Xử lý sự kiện `practice.completed`, cộng trừ `coin_balance`, thưởng mốc Streak 7/14/30 ngày (thuộc **GAMIFICATION** — `PRACTICE_MODES` chỉ hiển thị phần thưởng trả về trên màn Tổng kết).
- **Nhận diện giọng nói (Speech-to-Text / Speaking / Chấm phát âm micro):** Không nằm trong đặc tả 6 chế độ luyện tập của phiên bản cá nhân; chế độ `LISTENING` là nghe phát âm và gõ từ.
- **Chế độ Arcade chơi nhiều người thời gian thực (Multiplayer / PvP WebSocket) & Bảng xếp hạng trực tuyến:** Ứng dụng thiết kế gọn nhẹ cho cá nhân tự học, không yêu cầu WebSocket hay phòng đấu nhiều người.

---

## 5. Giả định

1. **Gộp `Mixed` và `Arcade` thành 2 biến thể dưới cùng enum `MIXED_ARCADE`:** Bảng `practice_sessions` trong `PROJECT.md` định nghĩa đúng 6 giá trị enum cho cột `mode` (`FLASHCARD`, `QUIZ`, `LISTENING`, `TYPING`, `MATCHING`, `MIXED_ARCADE`), trong khi `docs/02-modules-breakdown.md` mô tả chế độ thứ 6 gồm "Trộn ngẫu nhiên các chế độ, ghép câu và mini-game ôn từ". Vì vậy `PRACTICE_MODES` giữ nguyên enum `MIXED_ARCADE` (không sửa schema DB) và phân tách qua `config.arcadeVariant = 'MIXED' | 'ARCADE'` (mặc định `'MIXED'`).
2. **Không thêm endpoint REST mới ngoài hợp đồng của `SRS_PRACTICE`:** Toàn bộ 3 chế độ mới chạy thống nhất qua `POST /api/v1/practice/sessions/start`, `POST /api/v1/practice/sessions/:id/finish` và `POST /api/v1/practice/sessions/:id/abandon` (kèm trường mở rộng `modePayload` ở response `start` và `modeMeta` tùy chọn ở request `finish`), giúp lịch sử phiên học, SRS và Gamification hoạt động nhất quán không phân mảnh API.
3. **Nâng cấp/thay thế màn hình kết quả cơ bản của `SRS_PRACTICE` bằng `PracticeSessionSummary` thống nhất:** `SRS_PRACTICE-10` đã mô tả khung kết quả cơ bản sau khi gọi `finish`; `PRACTICE_MODES` sẽ hoàn thiện component `PracticeSessionSummary` đầy đủ (biểu đồ độ chính xác, tách xu chế độ + thưởng Streak, chi tiết biến động SRS từng từ, bảng xem lại có bộ lọc + TTS, ôn lại từ sai và đổi nhanh chế độ) dùng chung cho cả 6 chế độ trên `/practice`.
4. **Hành vi khi từ thiếu `exampleEn` trong chế độ Ghép câu (`SENTENCE_BUILD`):** Kho từ cá nhân do người dùng nhập nhanh có thể chưa có câu ví dụ tiếng Anh; để chế độ `MIXED` không bị lỗi hoặc bỏ qua từ, hệ thống tự động chuyển câu ghép câu của từ đó sang dạng **Ghép chữ cái (`WORD_SCRAMBLE`)** từ chính `term`.
5. **Quy ước lưu `modeMeta` trong `practice_sessions.config_json`:** Cột `config_json` sẵn có trên bảng `practice_sessions` được dùng để lưu cấu hình khởi tạo (`config`) và khi kết thúc phiên sẽ merge thêm trường `summaryMeta` (`arcadeVariant`, `arcadeScore`, `maxCombo`, `wrongAttempts`, `totalBoards`) mà không làm thay đổi cấu trúc bảng MySQL đã chốt ở `SETUP`.
6. **Chấm lỗi ghép nhầm trong `MATCHING` theo thẻ được chọn:** Khi người học ghép sai một cặp `(cardA, cardB)`, hệ thống đánh dấu `hasError = true` cho `wordId` của thẻ tiếng Anh (`term`) trong cặp đó (để chắc chắn từ vựng mà người dùng chưa phân biệt được sẽ được ghi nhận `isCorrect = false` trong SRS), đồng thời không phạt oan các cặp khác chưa đụng tới trên bảng.
7. **Thứ tự điều khiển bàn phím ưu tiên ô nhập liệu:** Trong `LISTENING`, `TYPING` và `ARCADE`, mọi phím ký tự chữ cái thông thường luôn đi thẳng vào ô gõ từ; các phím tắt điều khiển dùng tổ hợp có `Ctrl` (như `Ctrl + S` phát lại âm thanh) hoặc `Esc` (tạm dừng Arcade) để không bao giờ xung đột khi gõ tiếng Anh.

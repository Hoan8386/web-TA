# User Stories — Module AI_GEN (Tạo từ vựng bằng AI & Trích xuất OCR)

## 1. Tóm tắt phạm vi module

Module **AI_GEN** giúp người học tự động soạn bộ từ vựng tiếng Anh tốc độ cao bằng API Key cá nhân (`GEMINI_API_KEY`, model `gemini-2.5-flash`) mà **không có bất kỳ giới hạn lượt gọi theo ngày hay Paywall/VIP nào**:

- **3 Chế độ nhập liệu thông minh (`/ai` và Modal AI gắn trên `/words`):**
  1. **Theo chủ đề / Đoạn văn (`TOPIC`):** Nhập chủ đề học tập (kèm tùy chọn trình độ, số lượng từ) hoặc dán đoạn văn tiếng Anh để AI sinh danh sách từ vựng chuẩn (`term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`).
  2. **Đọc hiểu — Highlight (`HIGHLIGHT`):** Dán bài đọc tiếng Anh, bôi đen các từ/cụm từ chưa biết để AI giải nghĩa tiếng Việt và đặt ví dụ sát ngữ cảnh bài đọc.
  3. **Ảnh / File — OCR (`OCR_FILE`):** Dán ảnh trực tiếp từ clipboard (`Ctrl+V`) hoặc tải lên `JPG`, `PNG`, `WEBP`, `PDF`, `DOCX` → trích xuất văn bản (`pdf-parse`, `mammoth`) kết hợp OCR đa phương thức (Gemini Vision/PDF) thành danh sách từ vựng chuẩn.
- **Quản lý tiến trình bất đồng bộ trên MySQL (`ai_generation_jobs`):** Ghi nhận mọi yêu cầu vào bảng `ai_generation_jobs` (`PENDING` → `PROCESSING` → `COMPLETED` | `FAILED`), hỗ trợ polling qua `GET /api/v1/ai/jobs/:jobId` và xem lại các tác vụ gần đây mà không cần Redis/BullMQ.
- **Xem trước, Chỉnh sửa & Lưu hàng loạt:** Bảng Preview cho phép chọn/bỏ chọn, sửa nội dung trực tiếp từng từ, nghe thử phát âm TTS, chọn hoặc tạo nhanh bộ từ đích cá nhân và lưu hàng loạt qua API `POST /api/v1/decks/:deckId/words/bulk` của module **VOCAB**.
- **Tích hợp & Kiểm thử offline:** Xuất kiểu dữ liệu dùng chung tại `packages/shared/src/modules/ai.types.ts`, gắn nút mở Modal AI vào vùng slot sẵn có trên `/words`, xử lý lỗi cấu hình `GEMINI_API_KEY` rõ ràng và hỗ trợ Mock Adapter cho kiểm thử tự động không cần mạng.

---

## 2. Danh sách User Stories & Acceptance Criteria

### AI-01: Trang Tạo từ AI đa chế độ (`/ai`) và Modal AI mở nhanh từ Kho từ (`/words`)
**User Story:** Là người học cá nhân, tôi muốn truy cập công cụ tạo từ AI cả ở trang riêng đầy đủ (`/ai`) lẫn qua hộp thoại mở nhanh ngay tại Kho từ vựng (`/words`), để có thể soạn từ mới thuận tiện ở mọi ngữ cảnh học tập.

**Acceptance Criteria:**
- **AC1 (Hiển thị đầy đủ 3 tab tại trang `/ai`):**
  - **Given** người dùng đã đăng nhập và mở đường dẫn `/ai`.
  - **When** trang tải xong.
  - **Then** giao diện hiển thị 3 tab rõ ràng: **Chủ đề / Đoạn văn**, **Đọc hiểu (Highlight)** và **Ảnh / File (OCR)**, kèm khu vực bảng Xem trước (Preview) và nút xem Lịch sử tạo từ gần đây; không có bất kỳ bộ đếm giới hạn lượt/ngày hay thông báo nâng cấp VIP nào.
- **AC2 (Mở Modal AI từ vùng slot trên trang `/words`):**
  - **Given** người dùng đang ở trang Kho từ vựng `/words`.
  - **When** người dùng bấm nút **"Tạo từ bằng AI"** đặt trong vùng slot thanh công cụ của `/words`.
  - **Then** Modal AI Generator mở lên với đầy đủ 3 tab nhập liệu và bảng Xem trước dùng chung từ `components/ai/`; khi lưu thành công và đóng modal, danh sách từ trên `/words` tự động làm mới (`invalidateQueries`).
- **AC3 (Giữ ngữ cảnh khi chuyển tab và chọn sẵn Deck đích):**
  - **Given** người dùng mở `/ai?deckId=<id>` (hoặc mở Modal AI với `defaultDeckId`) và đã nhập dở nội dung ở tab 1 rồi bấm sang tab 2.
  - **When** người dùng quay lại tab 1.
  - **Then** dữ liệu vừa nhập ở tab 1 vẫn được giữ nguyên trong phiên hiện tại, và bộ chọn Deck đích mặc định chọn sẵn `<id>` (nếu là bộ từ cá nhân hợp lệ).

---

### AI-02: Tạo từ vựng bằng AI theo Chủ đề hoặc Đoạn văn (`TOPIC`)
**User Story:** Là người học ôn thi theo chủ đề (như IELTS, TOEIC, chuyên ngành) hoặc đang đọc một đoạn tài liệu tiếng Anh, tôi muốn nhập tên chủ đề hoặc dán đoạn văn để AI tự động sinh danh sách từ vựng đầy đủ IPA, từ loại, nghĩa tiếng Việt và ví dụ song ngữ, để không phải tra cứu thủ công từng từ.

**Acceptance Criteria:**
- **AC1 (Sinh từ vựng theo Chủ đề không giới hạn lượt):**
  - **Given** người dùng đang ở tab **Chủ đề / Đoạn văn**, chọn kiểu **Theo chủ đề**, nhập chủ đề (VD: `"IELTS Environment Band 7.5"`), chọn tùy chọn trình độ (`A1`–`C2` / `IELTS` / `TOEIC` / `Tự do`) và số lượng từ (`5–50`, mặc định `15`).
  - **When** người dùng bấm **"Tạo từ vựng"** và gửi `POST /api/v1/ai/generate-topic`.
  - **Then** Backend tạo bản ghi trong `ai_generation_jobs` với `mode = 'TOPIC'`, gọi Gemini `gemini-2.5-flash` trả về danh sách từ định dạng JSON chuẩn (mỗi từ có `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`), cập nhật `status = 'COMPLETED'`, `result_words_json`, `completed_at`, trả về `201` kèm `{ jobId, status, words }` và hiển thị ngay danh sách trên bảng Preview.
- **AC2 (Trích xuất từ vựng quan trọng từ Đoạn văn dán vào):**
  - **Given** người dùng chọn kiểu **Từ đoạn văn**, dán một đoạn văn tiếng Anh (`20–10.000` ký tự) và chọn số lượng từ mong muốn (`5–50`).
  - **When** gửi `POST /api/v1/ai/generate-topic` với `{ inputType: 'PASSAGE', content, count, level }`.
  - **Then** AI lọc ra các từ/cụm từ học thuật hoặc đáng chú ý trong đoạn văn, giải nghĩa phù hợp nội dung đoạn văn, lưu log job và trả danh sách từ về bảng Preview.
- **AC3 (Validate đầu vào):**
  - **Given** chủ đề rỗng hoặc quá `200` ký tự, đoạn văn dưới `20` ký tự hoặc vượt `10.000` ký tự, hoặc `count` ngoài khoảng `[1, 50]`.
  - **When** người dùng gửi form hoặc gọi thẳng API.
  - **Then** form hiển thị lỗi Zod ngay tại trường vi phạm và API trả `400 Bad Request` mà không gọi Gemini và không tạo job rác.

---

### AI-03: Giải nghĩa từ/cụm từ bôi đen theo ngữ cảnh bài đọc hiểu (`HIGHLIGHT`)
**User Story:** Là người học luyện đọc hiểu tiếng Anh, tôi muốn dán bài đọc và bôi đen các từ hoặc cụm từ chưa biết để AI giải nghĩa chính xác theo đúng ngữ cảnh trong bài, để hiểu đúng sắc thái nghĩa thay vì nghĩa tra từ điển chung chung.

**Acceptance Criteria:**
- **AC1 (Bôi đen chọn từ/cụm từ trực quan trên bài đọc):**
  - **Given** người dùng đang ở tab **Đọc hiểu (Highlight)** và đã dán một bài đọc tiếng Anh (`20–15.000` ký tự) vào khung đọc.
  - **When** người dùng dùng chuột bôi đen một từ hoặc cụm từ (VD: `"mitigate"`, `"take a toll on"`) và bấm nút nổi **"Thêm từ đã chọn"** (hoặc bấm trực tiếp vào từ để chọn nhanh).
  - **Then** cụm từ được thêm vào danh sách thẻ (chip) **Từ đã bôi đen** bên cạnh, tự động chuẩn hóa khoảng trắng, không thêm trùng lặp (không phân biệt hoa/thường), và cho phép bấm dấu `×` để xóa từng chip.
- **AC2 (Giải nghĩa chuẩn ngữ cảnh qua API):**
  - **Given** bài đọc hợp lệ và danh sách `highlights` có từ `1` đến `50` từ/cụm từ.
  - **When** người dùng bấm **"Giải nghĩa theo ngữ cảnh"** (`POST /api/v1/ai/extract-highlight` với `{ passage, highlights }`).
  - **Then** Backend lưu job `mode = 'HIGHLIGHT'` vào `ai_generation_jobs`, gửi cả `passage` lẫn danh sách `highlights` tới Gemini yêu cầu giải nghĩa từng mục đúng theo câu chứa nó trong bài đọc, trả về `201` với danh sách từ tương ứng (đủ `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi`) và hiển thị trên bảng Preview.
- **AC3 (Từ chối đầu vào không hợp lệ):**
  - **Given** `passage` trống/vượt `15.000` ký tự, hoặc mảng `highlights` rỗng / vượt `50` mục / có mục vượt `150` ký tự.
  - **When** bấm gửi hoặc gọi API trực tiếp.
  - **Then** nút gửi bị vô hiệu hóa khi chưa có từ bôi đen trên UI, và API trả `400 Bad Request` khi nhận payload sai quy cách.

---

### AI-04: Trích xuất từ vựng từ Ảnh bằng Dán Clipboard (`Ctrl+V`) hoặc Tải ảnh (`OCR_FILE`)
**User Story:** Là người học hay chụp màn hình bài đọc, sách giáo trình hoặc slide bài giảng, tôi muốn dán trực tiếp ảnh bằng `Ctrl+V` hoặc kéo thả ảnh lên để AI tự động nhận dạng OCR và bóc tách danh sách từ vựng, để chuyển ngay hình ảnh thành bộ từ ôn tập.

**Acceptance Criteria:**
- **AC1 (Dán ảnh trực tiếp bằng `Ctrl+V` hoặc kéo thả / chọn tệp):**
  - **Given** người dùng đang mở tab **Ảnh / File (OCR)** và có một ảnh trong clipboard (hoặc ảnh `JPG`/`PNG`/`WEBP` trên máy).
  - **When** người dùng nhấn `Ctrl+V` trên khu vực tải tệp (hoặc kéo thả / chọn tệp qua hộp thoại).
  - **Then** giao diện nhận diện tệp ảnh ngay lập tức, hiển thị ảnh thu nhỏ xem trước kèm tên tệp, dung lượng và nút gỡ/đổi tệp.
- **AC2 (Upload ảnh & khởi tạo Job OCR bất đồng bộ):**
  - **Given** ảnh hợp lệ (`image/jpeg`, `image/png`, `image/webp`, dung lượng `≤ 10 MB`).
  - **When** người dùng bấm **"Trích xuất từ vựng"** (`POST /api/v1/ai/extract-file` dạng `multipart/form-data`, kèm tùy chọn `maxWords` mặc định `30` và `targetDeckId`).
  - **Then** Backend kiểm tra định dạng và dung lượng, lưu tệp bằng tên UUID an toàn vào `website/uploads/ocr/`, tạo bản ghi `ai_generation_jobs` với `mode = 'OCR_FILE'`, `status = 'PENDING'`, `source_file_path`, kích hoạt tiến trình xử lý nền gửi ảnh tới Gemini 2.5 Flash multimodal, và trả ngay `202 Accepted` kèm `{ jobId, status: 'PENDING' }`.
- **AC3 (Hoàn tất OCR ảnh trả danh sách từ chuẩn):**
  - **Given** job OCR ảnh đang được xử lý nền.
  - **When** Gemini phân tích xong nội dung chữ trong ảnh và trả JSON từ vựng hợp lệ.
  - **Then** Backend lưu danh sách từ đã chuẩn hóa vào `result_words_json`, cập nhật `status = 'COMPLETED'`, `completed_at = NOW()`.

---

### AI-05: Trích xuất từ vựng từ tệp PDF và DOCX (`OCR_FILE`)
**User Story:** Là người học có nhiều tài liệu ôn thi dạng `.pdf` và `.docx`, tôi muốn tải trực tiếp tài liệu lên để hệ thống tự động đọc nội dung và trích xuất từ vựng tiêu biểu, để biến tài liệu học thành thẻ từ vựng trong vài giây.

**Acceptance Criteria:**
- **AC1 (Trích xuất từ tệp DOCX bằng `mammoth`):**
  - **Given** người dùng tải lên một tệp `.docx` hợp lệ (≤ `10 MB`) tại tab **Ảnh / File (OCR)**.
  - **When** Backend xử lý job `POST /api/v1/ai/extract-file`.
  - **Then** Worker nền dùng `mammoth` bóc tách văn bản thuần từ tệp `.docx`, cắt gọn an toàn nếu quá dài (tối đa ngưỡng token cấu hình), gửi văn bản tới Gemini để chọn lọc và giải nghĩa từ vựng, rồi cập nhật `ai_generation_jobs` sang `COMPLETED` kèm `result_words_json`.
- **AC2 (Trích xuất từ tệp PDF dạng văn bản lẫn PDF scan):**
  - **Given** người dùng tải lên một tệp `.pdf` hợp lệ (≤ `10 MB`).
  - **When** Worker nền xử lý tệp PDF.
  - **Then** Backend trước tiên dùng `pdf-parse` trích xuất lớp văn bản; nếu văn bản trích xuất đủ ý nghĩa (`≥ 50` ký tự không phải khoảng trắng) thì gửi văn bản tới Gemini; nếu là PDF dạng ảnh scan (không có lớp text hoặc text quá ngắn) thì gửi trực tiếp tệp PDF sang Gemini 2.5 Flash multimodal để OCR, và lưu kết quả vào `result_words_json`.
- **AC3 (Bảo mật & từ chối tệp không hợp lệ):**
  - **Given** người dùng chọn tệp sai định dạng (VD: `.exe`, `.zip`, `.txt`, `.mp4`), tệp rỗng `0 byte`, tệp vượt quá `10 MB`, hoặc tệp đổi đuôi giả mạo magic bytes/MIME không khớp.
  - **When** tải lên `POST /api/v1/ai/extract-file`.
  - **Then** API từ chối ngay với `400 Bad Request` (hoặc `413 Payload Too Large` nếu vượt dung lượng), thông báo lỗi rõ ràng bằng tiếng Việt và không lưu tệp lên đĩa `website/uploads/ocr/`.

---

### AI-06: Theo dõi tiến trình bất đồng bộ (Polling) & Lịch sử tác vụ AI
**User Story:** Là người học tải lên ảnh hoặc tài liệu PDF mất vài giây để OCR, tôi muốn thấy rõ trạng thái xử lý theo thời gian thực và có thể xem lại kết quả các lần tạo từ gần đây, để không phải chờ đợi mù mờ hoặc mất kết quả nếu lỡ đóng cửa sổ.

**Acceptance Criteria:**
- **AC1 (Polling trạng thái Job theo thời gian thực):**
  - **Given** Frontend nhận được `jobId` với `status = 'PENDING'` hoặc `'PROCESSING'` từ `POST /api/v1/ai/extract-file`.
  - **When** Frontend tự động gọi `GET /api/v1/ai/jobs/:jobId` định kỳ (mỗi `1.5–2` giây) cho tới khi trạng thái là `COMPLETED` hoặc `FAILED`.
  - **Then** giao diện hiển thị trạng thái trực quan ("Đang tải tệp...", "AI đang trích xuất từ vựng..."); ngay khi nhận `COMPLETED`, tự động dừng polling và nạp `words` vào bảng Preview; khi nhận `FAILED`, dừng polling và hiển thị `errorMessage` cùng nút **"Thử lại"**.
- **AC2 (Xem lại lịch sử các lần tạo từ gần đây):**
  - **Given** người dùng đã thực hiện một hoặc nhiều tác vụ AI (`TOPIC`, `HIGHLIGHT`, `OCR_FILE`).
  - **When** người dùng mở danh sách **Lịch sử gần đây** (gọi `GET /api/v1/ai/jobs?page=1&limit=10`) và bấm vào một job có trạng thái `COMPLETED`.
  - **Then** API trả về các job thuộc người dùng hiện tại sắp xếp mới nhất trước (`created_at DESC`) kèm `mode`, `status`, `wordCount`, `createdAt`, `targetDeckId`; khi bấm chọn job, bảng Preview nạp lại ngay `result_words_json` từ `GET /api/v1/ai/jobs/:jobId` mà không gọi lại Gemini.
- **AC3 (Cách ly quyền truy cập Job theo người dùng):**
  - **Given** `:jobId` không tồn tại hoặc thuộc về `user_id` khác.
  - **When** gọi `GET /api/v1/ai/jobs/:jobId`.
  - **Then** API trả về `404 Not Found` và không tiết lộ dữ liệu hay đường dẫn tệp của người khác.

---

### AI-07: Xem trước (Preview), Chỉnh sửa trực tiếp & Nghe thử danh sách từ AI
**User Story:** Là người học muốn đảm bảo độ chính xác của kho từ cá nhân, tôi muốn rà soát, bỏ chọn những từ đã biết, chỉnh sửa trực tiếp nghĩa/IPA/ví dụ và nghe thử phát âm ngay trên bảng xem trước trước khi lưu vào bộ từ.

**Acceptance Criteria:**
- **AC1 (Chọn / Bỏ chọn từ linh hoạt trên bảng Preview):**
  - **Given** bảng Preview đang hiển thị danh sách `N` từ do AI sinh ra.
  - **When** bảng vừa tải xong hoặc người dùng bấm checkbox tiêu đề / checkbox từng dòng.
  - **Then** mặc định toàn bộ các từ hợp lệ đều được chọn; người dùng có thể chọn tất cả, bỏ chọn tất cả hoặc chọn lẻ từng từ; nút lưu luôn hiển thị chính xác số lượng từ đang được chọn (VD: `"Lưu 12 từ vào bộ từ"`).
- **AC2 (Chỉnh sửa trực tiếp & xóa dòng trên bảng Preview):**
  - **Given** người dùng phát hiện một từ có nghĩa hoặc ví dụ chưa ưng ý trên bảng Preview.
  - **When** người dùng sửa trực tiếp các trường `term`, `ipa`, `partOfSpeech`, `meaning`, `exampleEn`, `exampleVi` hoặc bấm xóa dòng.
  - **Then** dữ liệu cập nhật ngay trên state của bảng Preview; nếu người dùng xóa trắng `term` hoặc `meaning` của một dòng đang được chọn thì dòng đó được đánh dấu cảnh báo lỗi và ngăn bấm lưu cho tới khi sửa hợp lệ hoặc bỏ chọn.
- **AC3 (Nghe thử phát âm ngay trên bảng Preview):**
  - **Given** người dùng muốn kiểm tra phát âm một từ AI vừa gợi ý.
  - **When** bấm biểu tượng loa trên dòng từ đó.
  - **Then** Frontend phát âm `term` thông qua `tts-player` dùng chung (Edge TTS + cache hoặc fallback Web Speech API theo giọng/tốc độ người dùng đã cài đặt).

---

### AI-08: Chọn / Tạo nhanh Bộ từ đích & Lưu hàng loạt từ Preview
**User Story:** Là người học đã duyệt xong danh sách từ AI tạo, tôi muốn chọn nhanh một bộ từ cá nhân hiện có hoặc tạo ngay bộ từ mới rồi lưu tất cả các từ đã chọn trong một lần bấm, để đưa từ vào chu trình học ngay lập tức.

**Acceptance Criteria:**
- **AC1 (Chọn bộ từ đích cá nhân hoặc tạo mới ngay trong luồng):**
  - **Given** bảng Preview có ít nhất 1 từ đang được chọn.
  - **When** người dùng mở danh sách chọn Deck đích (tải từ `GET /api/v1/decks`, chỉ liệt kê bộ từ cá nhân `is_system = false`).
  - **Then** người dùng có thể chọn bất kỳ bộ từ cá nhân nào, hoặc bấm **"+ Tạo bộ từ mới"** để mở form gọn (nhập `title`, chọn `folderId` tùy chọn → gọi `POST /api/v1/decks`), sau đó bộ từ vừa tạo tự động được chọn làm Deck đích mà không làm mất danh sách từ trên bảng Preview.
- **AC2 (Lưu hàng loạt qua API Bulk Add & xử lý trùng từ):**
  - **Given** người dùng đã chọn Deck đích hợp lệ, chọn chiến lược xử lý trùng lặp (`skip` mặc định | `overwrite` | `allow`) và bấm **"Lưu N từ vào bộ từ"**.
  - **When** Frontend gọi `POST /api/v1/decks/:deckId/words/bulk` với danh sách các từ đã chọn (và tùy chọn cập nhật `targetDeckId` cho job hiện tại).
  - **Then** các từ được lưu thành công vào bộ từ đích trong MySQL; UI hiển thị thông báo tổng kết rõ ràng (`Đã thêm X từ, cập nhật Y từ, bỏ qua Z từ trùng`) kèm liên kết **"Mở bộ từ ngay"** dẫn tới `/decks/[deckId]`.
- **AC3 (Ngăn lưu vào bộ từ hệ thống hoặc khi chưa chọn từ/bộ từ):**
  - **Given** chưa có từ nào được tick chọn, hoặc chưa chọn Deck đích, hoặc cố tình gửi `deckId` của bộ từ hệ thống (`is_system = true`).
  - **When** thao tác trên UI hoặc gọi API.
  - **Then** nút Lưu bị vô hiệu hóa khi thiếu điều kiện chọn; và ở phía API, `POST /api/v1/decks/:deckId/words/bulk` từ chối bộ từ hệ thống với `403 Forbidden`.

---

### AI-09: Chuẩn hóa dữ liệu đầu ra AI & Xử lý lỗi cấu hình `GEMINI_API_KEY` / Lỗi mạng
**User Story:** Là người dùng tự cài đặt và chạy ứng dụng trên máy cá nhân, tôi muốn hệ thống luôn xử lý an toàn khi tôi quên cấu hình `GEMINI_API_KEY`, khi Gemini trả JSON lệch chuẩn hoặc gặp lỗi kết nối, để biết chính xác cách khắc phục mà ứng dụng không bị sập.

**Acceptance Criteria:**
- **AC1 (Chuẩn hóa & làm sạch phản hồi JSON từ Gemini):**
  - **Given** Gemini trả về chuỗi JSON bọc trong markdown code fence (`` ```json ... ``` ``) hoặc có một vài phần tử thừa khoảng trắng / trường tùy chọn bị `null` / chuỗi quá dài.
  - **When** Backend parse và chuẩn hóa phản hồi qua bộ lọc Zod.
  - **Then** Backend bóc sạch code fence, trim chuỗi, chuẩn hóa trường rỗng thành `null`/chuỗi rỗng hợp lệ, cắt gọn an toàn theo độ dài tối đa của bảng `words` (`term ≤ 150`, `meaning ≤ 500`, `ipa ≤ 150`, `partOfSpeech ≤ 50`, `exampleEn/exampleVi ≤ 1000`), loại bỏ phần tử thiếu `term` hoặc `meaning` và khử trùng lặp `term` ngay trong cùng kết quả.
- **AC2 (Thông báo rõ ràng khi chưa cấu hình `GEMINI_API_KEY`):**
  - **Given** biến môi trường `GEMINI_API_KEY` bị bỏ trống hoặc chưa thiết lập (và không bật `AI_MOCK=true`).
  - **When** người dùng gọi bất kỳ endpoint sinh từ/OCR nào (`/ai/generate-topic`, `/ai/extract-highlight`, `/ai/extract-file`).
  - **Then** Backend không crash, trả về `503 Service Unavailable` với mã lỗi `AI_NOT_CONFIGURED` và thông điệp hướng dẫn thiết lập `GEMINI_API_KEY` trong tệp `.env`; giao diện hiển thị hộp thông báo rõ ràng và tuyệt đối không lộ bất kỳ giá trị secret nào.
- **AC3 (Xử lý lỗi nhà cung cấp, quá hạn timeout hoặc JSON hỏng không thể parse):**
  - **Given** Gemini API trả lỗi `401/403` (key sai), `429` (hết hạn mức miễn phí của key cá nhân), timeout (> `60s`), mất kết nối mạng hoặc trả nội dung không phải mảng từ hợp lệ.
  - **When** yêu cầu AI thất bại.
  - **Then** Backend cập nhật bản ghi `ai_generation_jobs` với `status = 'FAILED'`, `error_message` tiếng Việt thân thiện, `completed_at = NOW()`, trả lỗi chuẩn (`502 Bad Gateway` / `504 Gateway Timeout` với mã `AI_PROVIDER_ERROR` hoặc `AI_INVALID_RESPONSE`) cho request đồng bộ (hoặc để polling đọc trạng thái `FAILED` cho request bất đồng bộ), và cho phép người dùng bấm thử lại mà không mất dữ liệu đã nhập.

---

### AI-10: Hỗ trợ Mock AI Provider cho Kiểm thử tự động Offline
**User Story:** Là lập trình viên / người kiểm thử hệ thống, tôi muốn module AI có tầng trừu tượng nhà cung cấp hỗ trợ chế độ giả lập (Mock) chạy hoàn toàn offline, để bộ kiểm thử tự động (Jest + Supertest & Vitest) kiểm chứng trọn vẹn cả 3 chế độ AI/OCR mà không phụ thuộc Internet hay tiêu tốn quota Gemini API.

**Acceptance Criteria:**
- **AC1 (Tách biệt giao diện `AiProvider` và cấu hình `AI_MOCK=true`):**
  - **Given** ứng dụng API khởi chạy với biến môi trường `AI_MOCK=true` (hoặc override provider trong Jest TestingModule).
  - **When** gọi `POST /api/v1/ai/generate-topic`, `POST /api/v1/ai/extract-highlight` hoặc `POST /api/v1/ai/extract-file`.
  - **Then** hệ thống sử dụng `MockAiProvider` để sinh dữ liệu từ vựng tiếng Anh/Việt xác định (deterministic) khớp đúng schema `AiGeneratedWord[]`, vẫn thực hiện đầy đủ các bước validate đầu vào, lưu tệp OCR (nếu có), ghi bảng `ai_generation_jobs` trong MySQL và trả đúng format API chuẩn.
- **AC2 (Giả lập lỗi có kiểm soát trong kiểm thử):**
  - **Given** test case cần kiểm thử luồng `FAILED` hoặc `AI_NOT_CONFIGURED`.
  - **When** bộ test inject mock ném lỗi provider hoặc đặt `GEMINI_API_KEY=""` với `AI_MOCK=false`.
  - **Then** hệ thống chuyển đúng trạng thái `FAILED` trong MySQL, trả đúng HTTP status (`502`/`503`) và mã lỗi chuẩn để kiểm thử tự động xác nhận không có lỗi phát sinh ngoài ý muốn.

---

## 3. Business Rules & Giới hạn

1. **Không giới hạn lượt dùng & Không Paywall:**
   - Hoàn toàn không có cơ chế đếm quota lượt gọi AI theo ngày/tháng, không có VIP/PRO guard. Mọi tài khoản đã đăng nhập (`JwtAuthGuard`) đều sử dụng không giới hạn bằng `GEMINI_API_KEY` cá nhân.
2. **Mô hình AI & Định dạng dữ liệu bắt buộc:**
   - Sử dụng SDK `@google/genai` với model mặc định `gemini-2.5-flash` (có thể ghi đè tên model qua biến môi trường `GEMINI_MODEL` nếu cần).
   - Prompt và cấu hình `responseMimeType: "application/json"` yêu cầu trả về mảng đối tượng có đủ các trường: `term` (bắt buộc), `ipa` (tùy chọn), `partOfSpeech` (tùy chọn), `meaning` (bắt buộc, tiếng Việt), `exampleEn` (tùy chọn), `exampleVi` (tùy chọn).
3. **Giới hạn đầu vào an toàn theo từng chế độ:**
   - **Chủ đề (`TOPIC` — `inputType = 'TOPIC'`):** độ dài chủ đề `2–200` ký tự; số lượng từ `count` trong `[1, 50]` (mặc định `15`).
   - **Đoạn văn (`TOPIC` — `inputType = 'PASSAGE'`):** độ dài đoạn văn `20–10.000` ký tự; số lượng từ `count` trong `[1, 50]` (mặc định `15`).
   - **Đọc hiểu (`HIGHLIGHT`):** độ dài bài đọc `passage` `20–15.000` ký tự; số từ/cụm từ bôi đen `highlights` từ `1` đến `50` mục, mỗi mục `1–150` ký tự.
   - **Ảnh / File (`OCR_FILE`):**
     - Chỉ chấp nhận định dạng: `JPG`, `JPEG`, `PNG`, `WEBP`, `PDF`, `DOCX` (kiểm tra đồng thời phần mở rộng và MIME/magic bytes).
     - Dung lượng tệp tối đa: **10 MB** mỗi lần tải lên.
     - Số từ trích xuất tối đa mỗi tệp (`maxWords`): `1–100` (mặc định `30`).
     - Tên tệp lưu trên đĩa `website/uploads/ocr/` phải sinh bằng UUID + phần mở rộng hợp lệ đã lọc whitelist để tránh path traversal và ký tự đặc biệt trên Windows.
     - Với văn bản bóc từ `.docx`/`.pdf` text-based dài hơn `30.000` ký tự: tự động cắt gọn kèm thông báo nhẹ cho người dùng để tránh vượt ngưỡng xử lý và thời gian chờ quá lâu.
4. **Quy tắc vòng đời `ai_generation_jobs` & Timeout:**
   - Trạng thái hợp lệ: `PENDING` → `PROCESSING` → `COMPLETED` | `FAILED`.
   - Thời gian chờ tối đa cho một lần gọi Gemini API: **60 giây**; quá hạn tự động chuyển job sang `FAILED` với thông báo timeout.
   - Người dùng chỉ được xem các job có `user_id === currentUser.id`.
   - Trường `input_payload` lưu tóm tắt đầu vào (chủ đề, số từ yêu cầu, tên tệp gốc, danh sách highlights), không lưu nhị phân ảnh/file hay khóa API vào cột DB.
5. **Quy tắc lưu hàng loạt vào Deck đích:**
   - Chỉ được lưu vào bộ từ cá nhân thuộc người dùng hiện tại (`user_id === currentUser.id && is_system === false`).
   - Tái sử dụng hoàn toàn hợp đồng `POST /api/v1/decks/:deckId/words/bulk` của module **VOCAB** (mặc định `duplicateStrategy = 'skip'`, tối đa 500 từ/request).
6. **Bảo mật bí mật & Lưu trữ:**
   - `GEMINI_API_KEY` chỉ đọc từ biến môi trường Backend (`apps/api/.env`), tuyệt đối không gửi xuống Frontend (`NEXT_PUBLIC_*`) và không in ra log/error response.

---

## 4. Ngoài phạm vi (Out of Scope)

- **Quản lý Thư mục, Bộ từ, Bảng từ và Dịch vụ TTS:** CRUD Folder/Deck/Word, endpoint `POST /decks/:deckId/words/bulk` và dịch vụ `msedge-tts` thuộc module **VOCAB** (`AI_GEN` chỉ gọi/tái sử dụng).
- **Luyện tập, SRS & Thưởng xu:** Việc tạo từ bằng AI **không** tự động cộng xu, không tính Streak/Heatmap và không khởi tạo phiên luyện tập (thuộc **SRS_PRACTICE** & **GAMIFICATION**).
- **Widget trên Trang chủ (`/home`):** Việc gắn nút tắt hoặc thống kê AI lên Dashboard tổng hợp thuộc module **DASHBOARD** (tuy nhiên `AI_GEN` thiết kế sẵn Modal/trang `/ai` độc lập để `DASHBOARD` dễ dàng gọi).
- **Hàng đợi Redis / BullMQ & Đa nhà cung cấp AI (OpenAI/Claude):** Theo `PROJECT.md`, bản cá nhân chạy gọn trên Windows không bắt buộc Redis/BullMQ và chốt dùng duy nhất **Google Gemini (`gemini-2.5-flash`)** kèm Mock adapter cho test.
- **Tạo ảnh minh họa tự động cho từng từ bằng AI (Image Generation) & Tự động sinh sẵn toàn bộ MP3 hàng loạt:** Chỉ sinh dữ liệu văn bản từ vựng chuẩn (`term, ipa, partOfSpeech, meaning, exampleEn, exampleVi`); âm thanh được phát on-demand và cache bởi dịch vụ TTS của **VOCAB**.
- **Quản lý Quota / Giới hạn lượt AI / Gói trả phí:** Loại bỏ hoàn toàn theo định hướng cá nhân.
- **Chrome Extension:** Phần mở rộng trình duyệt bôi đen lưu từ trực tiếp trên web ngoài phạm vi web MVP.

---

## 5. Giả định

1. **Chế độ thực thi đồng bộ vs bất đồng bộ cho các endpoint AI:**
   - `POST /api/v1/ai/generate-topic` và `POST /api/v1/ai/extract-highlight` xử lý văn bản nhanh nên mặc định chạy đồng bộ (vẫn ghi đầy đủ bản ghi `ai_generation_jobs` từ `PROCESSING` → `COMPLETED`/`FAILED` và trả `201` kèm `jobId` và `words` ngay trong response để UX tức thì).
   - `POST /api/v1/ai/extract-file` (OCR ảnh/PDF/DOCX có thể tốn nhiều giây) chạy bất đồng bộ trong tiến trình nền của NestJS (`setImmediate` / background promise có bắt lỗi toàn cục), trả ngay `202 Accepted` kèm `jobId` để Frontend polling `GET /api/v1/ai/jobs/:jobId`.
2. **Bổ sung endpoint phụ trợ quản lý lịch sử & liên kết Deck cho Job:**
   - Bên cạnh 4 endpoint cốt lõi trong `docs/04-api-design.md` (`POST /ai/generate-topic`, `POST /ai/extract-highlight`, `POST /ai/extract-file`, `GET /ai/jobs/:jobId`), module **AI_GEN** bổ sung thêm `GET /api/v1/ai/jobs` (lấy lịch sử 10–20 job gần đây của người dùng để mở lại Preview nếu cần) và `PATCH /api/v1/ai/jobs/:jobId` (tùy chọn cập nhật `targetDeckId` sau khi người dùng chọn Deck đích và lưu thành công).
3. **Ngôn ngữ đầu ra chuẩn hóa Anh → Việt:**
   - Hệ thống phục vụ người Việt học tiếng Anh nên AI luôn sinh `term` và `exampleEn` bằng tiếng Anh, phiên âm chuẩn quốc tế `ipa` (ưu tiên Anh-Mỹ hoặc chuẩn từ điển phổ biến), `partOfSpeech` dạng chuẩn gọn (`noun`, `verb`, `adj`, `adv`, `phrase`, `idiom`, `prep`, `conj`), và `meaning`, `exampleVi` bằng tiếng Việt tự nhiên, đúng chính tả UTF-8.
4. **Dọn dẹp tệp OCR tạm trên ổ đĩa cá nhân:**
   - Tệp ảnh/PDF/DOCX tải lên được lưu tại `website/uploads/ocr/` và ghi đường dẫn vào `source_file_path` để phục vụ xử lý nền và kiểm tra khi cần; nếu gặp lỗi phân tích ngay khi đọc tệp không hợp lệ, hệ thống xóa tệp tạm ngay để tránh rác ổ đĩa (chưa cần cronjob dọn định kỳ phức tạp ở bản MVP).
5. **Tương thích tuyệt đối trên Windows:**
   - Mọi thao tác đọc/ghi tệp trong `website/uploads/ocr/` dùng `path.join` / `path.resolve` chuẩn Node.js, tự động tạo thư mục (`fs.mkdir(..., { recursive: true })`) nếu chưa tồn tại, và sử dụng đường dẫn URL chuẩn `/` khi lưu `source_file_path`.
6. **Xử lý trường hợp bảng `ai_generation_jobs` đang `PROCESSING` khi server khởi động lại:**
   - Vì dùng xử lý nền trong tiến trình Node.js (không dùng Redis/BullMQ), nếu server đột ngột tắt giữa chừng khi một job OCR đang chạy, Frontend polling có ngưỡng tối đa (VD: 90 giây) để báo hết thời gian chờ và cho phép người dùng gửi lại tệp một cách an toàn.

# User Stories — Module ROADMAPS (Lộ trình học tập)

## 1. Tóm tắt phạm vi module

Module **ROADMAPS** chịu trách nhiệm tổ chức, hiển thị, lọc tìm kiếm, theo dõi tiến độ và ghim các lộ trình học từ vựng theo mục tiêu ôn thi hoặc chủ đề dài hạn (IELTS, TOEIC, THPT, SAT, Chuyên ngành, Giao tiếp...) trong **Personal Vocabulary App**:

- **Danh sách lộ trình (`/roadmaps`, `GET /api/v1/roadmaps`):** Hiển thị toàn bộ lộ trình đã xuất bản (`is_published = true`) kèm ảnh bìa, mô tả, phân loại (`category`), trình độ (`level`), số bộ từ, số từ, tiến độ `%` của người dùng hiện tại, số từ đến hạn ôn SRS (`dueCount`) và trạng thái ghim; hỗ trợ lọc, tìm kiếm từ khóa và phân trang.
- **Chi tiết lộ trình & Bộ từ mở 100% (`/roadmap/[slug]`, `GET /api/v1/roadmaps/:slug`):** Hiển thị tổng quan tiến độ toàn lộ trình, nút mở nhanh **Ôn tập SRS** cho cả lộ trình và danh sách đầy đủ các bộ từ (`decks`) sắp xếp theo `sort_order`. **Toàn bộ Deck đều mở sẵn 100%**, không có khóa VIP/PRO hay khóa tuần tự.
- **Ghim / Bỏ ghim lộ trình (`POST /api/v1/roadmaps/:id/pin`):** Cho phép người học ghim lộ trình đang theo đuổi lên khu vực ưu tiên trên `/roadmaps` và cung cấp dữ liệu/component tái sử dụng để hiển thị trên đầu Dashboard (`/home`).
- **Tích hợp kiểu dữ liệu & giao diện:** Định nghĩa hợp đồng kiểu dữ liệu tại `packages/shared/src/modules/roadmaps.types.ts`, API/hooks tại `features/roadmaps/` và các component tái sử dụng tại `components/roadmaps/` theo phong cách vở ghi chép (Light/Dark mode).

---

## 2. Danh sách User Stories & Acceptance Criteria

### ROADMAPS-01: Xem danh sách lộ trình học đã xuất bản
**User Story:** Là người học cá nhân, tôi muốn xem danh sách các lộ trình học đã xuất bản kèm thông tin phân loại, số bộ từ và tiến độ hoàn thành của mình, để dễ dàng nắm bắt tổng quan các lộ trình có sẵn trong hệ thống.

**Acceptance Criteria:**
- **AC1 (Tải danh sách lộ trình thành công):**
  - **Given** người dùng đã đăng nhập và cơ sở dữ liệu có các lộ trình với `is_published = true`.
  - **When** người dùng mở trang `/roadmaps` và Frontend gọi `GET /api/v1/roadmaps`.
  - **Then** API trả về `200` theo chuẩn `{ success: true, data: [...], meta: { page, limit, total } }`; mỗi phần tử có đủ `id`, `slug`, `title`, `description`, `category`, `level`, `coverImage`, `deckCount`, `totalWords`, `masteredWords`, `progressPct`, `dueCount`, `isPinned`, `pinnedAt`; giao diện hiển thị thẻ lộ trình rõ ràng, **không** có bất kỳ nhãn VIP/PRO hay biểu tượng khóa trả phí nào.
- **AC2 (Ẩn lộ trình chưa xuất bản):**
  - **Given** bảng `roadmaps` có cả bản ghi `is_published = true` và `is_published = false`.
  - **When** người học gọi `GET /api/v1/roadmaps`.
  - **Then** kết quả chỉ chứa các lộ trình có `is_published = true` và `meta.total` không tính các lộ trình nháp.
- **AC3 (Trạng thái đang tải, rỗng và lỗi):**
  - **Given** người dùng truy cập `/roadmaps`.
  - **When** dữ liệu đang tải, hoặc chưa có lộ trình nào được xuất bản, hoặc API trả lỗi mạng/server.
  - **Then** giao diện lần lượt hiển thị khung Skeleton khi đang tải, thông báo trạng thái rỗng rõ ràng khi danh sách trống, hoặc thông báo lỗi kèm nút "Thử lại" khi gọi API thất bại.
- **AC4 (Yêu cầu xác thực):**
  - **Given** request không có hoặc dùng Access Token không hợp lệ.
  - **When** gọi `GET /api/v1/roadmaps`.
  - **Then** API từ chối với `401 Unauthorized`.

---

### ROADMAPS-02: Lọc lộ trình theo danh mục, trình độ và tìm kiếm từ khóa
**User Story:** Là người học đang ôn thi theo mục tiêu cụ thể, tôi muốn lọc lộ trình theo danh mục, trình độ và tìm kiếm bằng từ khóa, để nhanh chóng tìm ra đúng lộ trình phù hợp mà không phải cuộn qua toàn bộ danh sách.

**Acceptance Criteria:**
- **AC1 (Lọc theo `category` và `level`):**
  - **Given** hệ thống có nhiều lộ trình thuộc các danh mục khác nhau (VD: `IELTS`, `TOEIC`, `THPT`, `SAT`, `Chuyên ngành`, `Giao tiếp`) và trình độ (`A1`–`C2`, `Band 6.5+`...).
  - **When** người dùng chọn bộ lọc danh mục và/hoặc trình độ tại `/roadmaps` (`GET /api/v1/roadmaps?category=...&level=...`).
  - **Then** API chỉ trả về các lộ trình khớp đồng thời tất cả điều kiện đang chọn và cập nhật chính xác `meta.total`.
- **AC2 (Tìm kiếm từ khóa tiếng Việt / tiếng Anh):**
  - **Given** người dùng nhập từ khóa vào ô tìm kiếm trên `/roadmaps` (VD: `"ielts"` hoặc `"giao tiếp"`).
  - **When** gửi yêu cầu `GET /api/v1/roadmaps?search=...` (có debounce trên UI).
  - **Then** API chuẩn hóa `trim()` từ khóa, tìm kiếm không phân biệt hoa/thường trên `title` và `description` (UTF-8), trả về các lộ trình khớp; nếu `search` chỉ gồm khoảng trắng thì bỏ qua điều kiện tìm kiếm.
- **AC3 (Phân trang & Xóa bộ lọc khi không có kết quả):**
  - **Given** người dùng áp dụng bộ lọc/từ khóa không khớp lộ trình nào hoặc danh sách nhiều hơn 1 trang (`page`, `limit`).
  - **When** API trả về danh sách rỗng hoặc nhiều trang.
  - **Then** khi có nhiều trang, người dùng chuyển trang chính xác theo `meta`; khi không có kết quả khớp bộ lọc, UI hiển thị thông báo "Không tìm thấy lộ trình phù hợp" kèm nút "Xóa bộ lọc" để khôi phục danh sách mặc định.

---

### ROADMAPS-03: Xem chi tiết lộ trình & toàn bộ bộ từ mở khóa 100%
**User Story:** Là người học cá nhân, tôi muốn xem trang chi tiết của một lộ trình gồm toàn bộ các bộ từ (Deck) theo đúng thứ tự học và đều mở khóa 100%, để chủ động học từ đầu hoặc chọn bất kỳ chủ đề nào cần thiết ngay lập tức.

**Acceptance Criteria:**
- **AC1 (Hiển thị đầy đủ chi tiết lộ trình và thứ tự Deck):**
  - **Given** tồn tại lộ trình đã xuất bản với `slug` hợp lệ và nhiều Deck con có `sort_order` khác nhau.
  - **When** người dùng truy cập `/roadmap/[slug]` và gọi `GET /api/v1/roadmaps/:slug`.
  - **Then** API trả về `200` gồm thông tin lộ trình (`id`, `slug`, `title`, `description`, `category`, `level`, `coverImage`, `isPinned`, `pinnedAt`), tổng hợp tiến độ (`totalDecks`, `totalWords`, `masteredWords`, `learningWords`, `unlearnedWords`, `progressPct`, `dueCount`) và mảng `decks` sắp xếp tăng dần theo `sort_order ASC` (phụ theo `id ASC`).
- **AC2 (Mở khóa 100% mọi bộ từ — không Paywall, không khóa tuần tự):**
  - **Given** lộ trình có từ 2 Deck trở lên và người dùng có tiến độ `0%` ở Deck đầu tiên.
  - **When** người dùng xem trang `/roadmap/[slug]`.
  - **Then** mọi Deck từ đầu đến cuối đều ở trạng thái mở hoàn toàn (không có biểu tượng ổ khóa, không có lớp mờ chặn tương tác, không hiện modal yêu cầu nâng cấp VIP/PRO hay bắt hoàn thành Deck trước).
- **AC3 (Xử lý `slug` không tồn tại hoặc chưa xuất bản):**
  - **Given** `slug` không tồn tại trong bảng `roadmaps` hoặc thuộc lộ trình có `is_published = false`.
  - **When** gọi `GET /api/v1/roadmaps/:slug` hoặc mở `/roadmap/[slug]`.
  - **Then** API trả về `404 Not Found` và giao diện hiển thị trạng thái "Không tìm thấy lộ trình" kèm nút quay lại `/roadmaps`.

---

### ROADMAPS-04: Tính toán và hiển thị tiến độ học tập chính xác theo từng người dùng
**User Story:** Là người học cá nhân, tôi muốn thanh tiến độ `%` và số liệu từ đã thuộc/đang học/chưa học của cả lộ trình lẫn từng bộ từ luôn phản ánh đúng kết quả học của riêng tôi, để theo dõi sát tiến trình hoàn thành mục tiêu.

**Acceptance Criteria:**
- **AC1 (Tính đúng tiến độ ở cấp Deck và cấp Lộ trình):**
  - **Given** một lộ trình có nhiều Deck chứa các từ trong `words`, và người dùng hiện tại đã có các bản ghi tiến độ khác nhau trong `user_word_progress` (`MASTERED`, `LEARNING`, `UNLEARNED`, `is_manual_mastered`).
  - **When** gọi `GET /api/v1/roadmaps` hoặc `GET /api/v1/roadmaps/:slug`.
  - **Then** ở từng Deck và tổng toàn lộ trình:
    - `totalWords` bằng tổng số từ thuộc phạm vi tương ứng.
    - `masteredWords` bằng số từ có `mastery_status = 'MASTERED'` hoặc `is_manual_mastered = true`.
    - `learningWords` bằng số từ có `mastery_status = 'LEARNING'` và `is_manual_mastered = false`.
    - `unlearnedWords = totalWords - masteredWords - learningWords`.
    - `progressPct = Math.round((masteredWords / totalWords) * 100)` nằm trong `[0, 100]`.
- **AC2 (Xử lý an toàn khi bộ từ hoặc lộ trình chưa có từ nào):**
  - **Given** một lộ trình hoặc một Deck con có `totalWords = 0`.
  - **When** API tính toán tiến độ và Frontend hiển thị thanh tiến độ.
  - **Then** API trả về `totalWords = 0`, `masteredWords = 0`, `learningWords = 0`, `unlearnedWords = 0`, `progressPct = 0`, `dueCount = 0` (không lỗi chia cho `0`, không hiển thị `NaN%`).
- **AC3 (Cô lập tiến độ giữa các người dùng):**
  - **Given** người dùng A đã thuộc 50% từ trong lộ trình X, còn người dùng B chưa học từ nào trong lộ trình X.
  - **When** người dùng B đăng nhập và gọi `GET /api/v1/roadmaps` hoặc `GET /api/v1/roadmaps/:slug` của X.
  - **Then** tiến độ trả về cho B là `masteredWords = 0`, `progressPct = 0`, hoàn toàn độc lập với dữ liệu của A.

---

### ROADMAPS-05: Ghim và bỏ ghim lộ trình học
**User Story:** Là người học cá nhân, tôi muốn ghim các lộ trình mình đang tập trung ôn luyện và bỏ ghim khi đã học xong, để giữ danh sách mục tiêu hiện tại gọn gàng và dễ truy cập.

**Acceptance Criteria:**
- **AC1 (Ghim lộ trình chưa được ghim):**
  - **Given** người dùng đang xem một lộ trình đã xuất bản có `isPinned = false` tại `/roadmaps` hoặc `/roadmap/[slug]`.
  - **When** người dùng bấm nút "Ghim lộ trình" (`POST /api/v1/roadmaps/:id/pin`).
  - **Then** Backend chèn bản ghi `(user_id, roadmap_id, pinned_at = NOW())` vào `user_pinned_roadmaps`, trả về `200` với `{ roadmapId, isPinned: true, pinnedAt }`; giao diện chuyển trạng thái nút sang "Đã ghim" và làm mới cache liên quan ngay lập tức.
- **AC2 (Bỏ ghim lộ trình đang được ghim):**
  - **Given** lộ trình đã có bản ghi tương ứng trong `user_pinned_roadmaps` của người dùng hiện tại (`isPinned = true`).
  - **When** người dùng bấm lại nút "Đã ghim / Bỏ ghim" (`POST /api/v1/roadmaps/:id/pin`).
  - **Then** Backend xóa bản ghi khỏi `user_pinned_roadmaps`, trả về `200` với `{ roadmapId, isPinned: false, pinnedAt: null }`; giao diện cập nhật bỏ ghim ngay lập tức.
- **AC3 (Từ chối ghim lộ trình không tồn tại hoặc chưa xuất bản):**
  - **Given** `id` không tồn tại hoặc thuộc lộ trình có `is_published = false`.
  - **When** gửi `POST /api/v1/roadmaps/:id/pin`.
  - **Then** API trả về `404 Not Found` và không thay đổi bảng `user_pinned_roadmaps`.
- **AC4 (Độc lập trạng thái ghim giữa các người dùng):**
  - **Given** người dùng A đã ghim lộ trình X.
  - **When** người dùng B xem lộ trình X hoặc tự ghim/bỏ ghim X.
  - **Then** trạng thái ghim của A và B được lưu độc lập theo khóa chính tổng hợp `(user_id, roadmap_id)`, không ghi đè lẫn nhau.

---

### ROADMAPS-06: Hiển thị ưu tiên lộ trình đã ghim & cung cấp widget cho Dashboard
**User Story:** Là người học cá nhân, tôi muốn các lộ trình đã ghim luôn nổi bật ở đầu trang Lộ trình và sẵn sàng hiển thị trên đầu trang chủ `/home`, để mở ứng dụng lên là vào học ngay lộ trình ưu tiên.

**Acceptance Criteria:**
- **AC1 (Truy vấn riêng lộ trình đã ghim qua API):**
  - **Given** người dùng đã ghim nhiều lộ trình ở các thời điểm khác nhau.
  - **When** gọi `GET /api/v1/roadmaps?pinnedOnly=true`.
  - **Then** API chỉ trả về các lộ trình đã ghim (và vẫn đang `is_published = true`) của người dùng hiện tại, sắp xếp theo `pinned_at DESC` (ghim gần nhất đứng đầu), kèm đủ thông tin `progressPct` và `dueCount`.
- **AC2 (Khu vực ưu tiên trên `/roadmaps`):**
  - **Given** người dùng có ít nhất 1 lộ trình đã ghim và mở `/roadmaps` (chưa lọc từ khóa).
  - **When** trang hiển thị dữ liệu.
  - **Then** các lộ trình đã ghim được hiển thị nổi bật ở khu vực "Lộ trình đã ghim" phía trên danh sách tổng (hoặc bật nhanh bộ lọc "Đã ghim"), và cập nhật tức thì khi người dùng ghim/bỏ ghim bất kỳ lộ trình nào.
- **AC3 (Hook và Component tái sử dụng cho module `DASHBOARD`):**
  - **Given** module `DASHBOARD` cần hiển thị khối lộ trình đã ghim trên `/home`.
  - **When** import hook (`usePinnedRoadmaps`) và component hiển thị thẻ lộ trình đã ghim từ `features/roadmaps/` và `components/roadmaps/`.
  - **Then** component render đầy đủ tiêu đề, danh mục, thanh tiến độ `%`, nút bỏ ghim, nút mở nhanh `/roadmap/[slug]` và nút ôn tập SRS, đồng thời hiển thị gợi ý dẫn tới `/roadmaps` khi người dùng chưa ghim lộ trình nào.

---

### ROADMAPS-07: Mở nhanh Ôn tập SRS và Luyện tập cho toàn bộ lộ trình
**User Story:** Là người học đang theo một lộ trình dài hạn, tôi muốn thấy ngay số từ đến hạn ôn SRS của cả lộ trình và bấm mở nhanh phiên Ôn tập SRS ngay tại trang chi tiết, để duy trì trí nhớ dài hạn cho toàn bộ từ đã học trong lộ trình.

**Acceptance Criteria:**
- **AC1 (Tính và hiển thị số từ đến hạn ôn `dueCount`):**
  - **Given** người dùng đã học một số từ thuộc các Deck của lộ trình và có `N` từ thỏa `user_word_progress.next_review_at <= NOW()` (thuộc `user_id` hiện tại).
  - **When** người dùng mở `/roadmap/[slug]`.
  - **Then** API trả về `dueCount = N`, và nút hành động chính **"Ôn tập SRS"** trên phần đầu trang chi tiết hiển thị rõ huy hiệu số từ đến hạn (`N từ đến hạn`).
- **AC2 (Điều hướng mở nhanh Ôn tập SRS theo lộ trình):**
  - **Given** lộ trình có `totalWords > 0`.
  - **When** người dùng bấm nút **"Ôn tập SRS"** trên `/roadmap/[slug]`.
  - **Then** ứng dụng điều hướng trực tiếp tới `/practice?roadmapId=<roadmapId>&mode=srs` (và cung cấp thêm nút/tùy chọn luyện tập toàn bộ lộ trình tới `/practice?roadmapId=<roadmapId>`).
- **AC3 (Xử lý biên khi lộ trình chưa có từ hoặc chưa có từ đến hạn):**
  - **Given** lộ trình có `totalWords = 0` hoặc (`totalWords > 0` và `dueCount = 0`).
  - **When** trang `/roadmap/[slug]` được hiển thị.
  - **Then** khi `totalWords = 0`, nút **Ôn tập SRS** và **Luyện tập lộ trình** bị vô hiệu hóa kèm chú thích "Lộ trình chưa có từ vựng"; khi `totalWords > 0` và `dueCount = 0`, hệ thống hiển thị rõ trạng thái "Không có từ đến hạn" và vẫn cho phép bấm vào luyện tập toàn lộ trình hoặc mở trang ôn SRS.

---

### ROADMAPS-08: Điều hướng xem chi tiết và luyện tập từng bộ từ trong lộ trình
**User Story:** Là người học cá nhân, tôi muốn từ mỗi bộ từ (Deck) trong trang chi tiết lộ trình có thể mở xem bảng từ vựng hoặc bắt đầu luyện tập ngay bộ từ đó, để học từng bài học một cách linh hoạt.

**Acceptance Criteria:**
- **AC1 (Thông tin đầy đủ trên từng thẻ Deck):**
  - **Given** người dùng đang xem danh sách Deck trên `/roadmap/[slug]`.
  - **When** các Deck được hiển thị theo thứ tự `sort_order`.
  - **Then** mỗi thẻ Deck hiển thị số thứ tự bài, tiêu đề, mô tả ngắn, số từ đã thuộc / tổng số từ (`masteredWords / totalWords`), thanh tiến độ `%`, số từ đến hạn ôn (nếu `> 0`), cùng 2 hành động rõ ràng: **"Xem từ vựng"** và **"Luyện tập"**.
- **AC2 (Điều hướng sang bảng từ và phiên luyện tập của Deck):**
  - **Given** một Deck thuộc lộ trình có `totalWords > 0`.
  - **When** người dùng bấm **"Xem từ vựng"** hoặc bấm **"Luyện tập"**.
  - **Then** **"Xem từ vựng"** điều hướng tới `/decks/<deckId>` và **"Luyện tập"** điều hướng tới `/practice?deckId=<deckId>&roadmapId=<roadmapId>`.
- **AC3 (Bộ từ trống trong lộ trình):**
  - **Given** một Deck con chưa có từ nào (`totalWords = 0`).
  - **When** thẻ Deck được hiển thị trên `/roadmap/[slug]`.
  - **Then** vẫn cho phép bấm **"Xem từ vựng"** (`/decks/<deckId>`), nhưng nút **"Luyện tập"** bị vô hiệu hóa kèm chú thích "Bộ từ chưa có từ vựng" để tránh mở phiên học rỗng.

---

## 3. Business Rules & Giới hạn

1. **Không thương mại hóa — Mở khóa 100% nội dung:**
   - Toàn bộ các lộ trình đã xuất bản và toàn bộ các Deck con bên trong đều mở khóa 100% cho mọi tài khoản đã đăng nhập.
   - Tuyệt đối không kiểm tra gói VIP/PRO, không khóa Deck theo tiến độ bài trước, không giới hạn số lượng lộ trình được theo học hay số lượng lộ trình được ghim.
2. **Xác thực, Quyền truy cập & Trạng thái xuất bản:**
   - Toàn bộ endpoint của module (`/api/v1/roadmaps`, `/api/v1/roadmaps/:slug`, `/api/v1/roadmaps/:id/pin`) bắt buộc qua `JwtAuthGuard` và chỉ đọc/ghi trạng thái cá nhân theo `userId` lấy từ `@CurrentUser()`.
   - Module `ROADMAPS` chỉ phục vụ luồng đọc lộ trình và ghim/bỏ ghim cho người học; mọi lộ trình có `is_published = false` đều bị ẩn khỏi danh sách và trả `404 Not Found` khi truy cập theo `slug` hoặc cố ghim theo `id`.
3. **Quy tắc tính tiến độ & SRS `dueCount`:**
   - Chỉ tính các từ nằm trong các Deck có `decks.roadmap_id = roadmaps.id`.
   - Từ được xem là **Đã thuộc (`masteredWords`)** khi có bản ghi `user_word_progress` của user hiện tại với `mastery_status = 'MASTERED'` hoặc `is_manual_mastered = true`.
   - Từ được xem là **Đang học (`learningWords`)** khi `mastery_status = 'LEARNING'` và `is_manual_mastered = false`.
   - Từ **Chưa học (`unlearnedWords`)** = `totalWords - masteredWords - learningWords` (bao gồm cả các từ chưa có bản ghi trong `user_word_progress` và các từ có `mastery_status = 'UNLEARNED'`).
   - `progressPct`: số nguyên `0..100` tính theo `Math.round((masteredWords / totalWords) * 100)`; nếu `totalWords === 0` thì `progressPct = 0`.
   - `dueCount`: số từ thuộc lộ trình/deck có bản ghi `user_word_progress` của user hiện tại thỏa `next_review_at IS NOT NULL AND next_review_at <= NOW()`.
4. **Quy tắc ghim lộ trình:**
   - Bảng `user_pinned_roadmaps` dùng khóa chính tổng hợp `(user_id, roadmap_id)` đảm bảo không trùng bản ghi.
   - `POST /api/v1/roadmaps/:id/pin` hoạt động theo cơ chế toggle an toàn trong MySQL: chưa ghim thì tạo mới (`pinned_at = NOW()`), đã ghim thì xóa.
   - Khi lọc `pinnedOnly=true`, kết quả sắp xếp theo `pinned_at DESC`.
5. **Ràng buộc tìm kiếm, lọc, sắp xếp & phân trang:**
   - `page`: số nguyên `>= 1` (mặc định `1`); `limit`: số nguyên trong `[1, 50]` (mặc định `20`).
   - `search`: chuỗi sau khi `trim()`, tối đa **100 ký tự**; `category` và `level`: tối đa **50 ký tự**; giá trị vượt ngưỡng hoặc sai kiểu trả về `400 Bad Request` qua `ValidationPipe`.
   - Danh sách lộ trình mặc định sắp xếp ưu tiên lộ trình đã ghim (`pinned_at DESC`) rồi đến `created_at DESC` (hoặc `title ASC` khi cùng trạng thái). Danh sách Deck con trong `/roadmaps/:slug` luôn sắp xếp theo `sort_order ASC, id ASC`.
6. **Chuẩn Response, Hiệu năng & Kiểu dữ liệu dùng chung:**
   - Mọi API tuân thủ chuẩn `{ success, data, meta? }` và `{ success: false, error: { code, message } }`.
   - Truy vấn thống kê tổng từ, đã thuộc và đến hạn ôn phải sử dụng truy vấn tổng hợp (`GROUP BY` / batch query) trên MySQL thay vì truy vấn N+1 theo từng lộ trình/deck.
   - Toàn bộ DTO/type chia sẻ FE–BE đặt tại `website/packages/shared/src/modules/roadmaps.types.ts`.
7. **Giao diện nhất quán:**
   - Các trang `/roadmaps`, `/roadmap/[slug]` và `components/roadmaps/*` tuân thủ phong cách "vở ghi chép" (Notebook theme), hiển thị rõ trên cả Light/Dark mode và responsive cho desktop/mobile.

---

## 4. Ngoài phạm vi (Out of Scope)

- **Quản trị CRUD lộ trình và import bộ từ chuẩn:** Tạo/sửa/xóa lộ trình, bật/tắt `is_published`, sắp xếp lại `sort_order` hoặc import bộ từ hàng loạt vào lộ trình (thuộc module **ADMIN** — `POST /api/v1/admin/roadmaps`, `/admin`).
- **Quản lý kho từ vựng & bảng từ chi tiết:** Tạo/sửa/xóa thư mục/deck cá nhân, xem bảng từ chi tiết `/decks/[deckId]`, đánh dấu thuộc thủ công và phát âm TTS (thuộc module **VOCAB**).
- **Chạy phiên luyện tập & Thuật toán SRS Lv0–Lv5:** Khởi tạo/kết thúc phiên học, tính toán lên/hạ cấp SRS, Modal ôn tập SRS chi tiết và 6 chế độ luyện tập tại `/practice` (thuộc **SRS_PRACTICE** & **PRACTICE_MODES**).
- **Lắp ghép bố cục trang chủ `/home`:** Tích hợp đồng thời các widget thống kê tổng, Streak, Heatmap, nút ôn nhanh và khối lộ trình đã ghim lên `/home` (thuộc module **DASHBOARD** — module **ROADMAPS** chỉ cung cấp API, hook và component thẻ lộ trình đã ghim).
- **Thương mại hóa & Xã hội hóa:** Gói VIP/PRO, Paywall khóa bộ từ, bình luận/đánh giá lộ trình công cộng hoặc chia sẻ lộ trình giữa nhiều người dùng.

---

## 5. Giả định

1. **Mở rộng tham số truy vấn cho `GET /api/v1/roadmaps`:** Ngoài `category` và `search` nêu tại `docs/04-api-design.md`, bổ sung các query param tùy chọn `level`, `pinnedOnly` (`true`/`false`), `page`, `limit` để phục vụ cả trang `/roadmaps` lẫn khối lộ trình đã ghim trên `/home` mà không cần phát sinh endpoint dư thừa.
2. **Quy ước định danh tham số đường dẫn:** Giữ nguyên đặc tả `docs/04-api-design.md`: `GET /api/v1/roadmaps/:slug` tra cứu bằng `slug` (khớp route Frontend `/roadmap/[slug]`), trong khi `POST /api/v1/roadmaps/:id/pin` nhận `id` của lộ trình.
3. **Định nghĩa nhất quán trạng thái từ vựng từ `user_word_progress`:** Từ chưa có bản ghi trong `user_word_progress` của user hiện tại được tính là `UNLEARNED` (và không tính vào `dueCount`); từ có `is_manual_mastered = true` luôn được tính vào `masteredWords` kể cả khi `srs_level < 5`; `dueCount` chỉ đếm các từ đã có bản ghi `user_word_progress` với `next_review_at <= NOW()`.
4. **Quy ước làm tròn phần trăm tiến độ:** `progressPct` dùng số nguyên trong đoạn `0..100` (`Math.round`) để hiển thị gọn trên thanh tiến độ và thẻ lộ trình; khi `totalWords = 0` mặc định trả về `0`.
5. **Hợp đồng điều hướng sang module khác qua Query Params:** Các nút hành động trên `/roadmap/[slug]` điều hướng theo quy ước rõ ràng: `/practice?roadmapId=<id>&mode=srs` (Ôn tập SRS toàn lộ trình), `/practice?roadmapId=<id>` (Luyện tập toàn lộ trình), `/practice?deckId=<deckId>&roadmapId=<id>` (Luyện tập từng Deck), và `/decks/<deckId>` (Xem danh sách từ của Deck). Nhờ đó `ROADMAPS` phát triển và kiểm thử độc lập với `SRS_PRACTICE` và `VOCAB`.
6. **Không giới hạn số lượng lộ trình ghim:** Với quy mô sử dụng cá nhân, người học có thể ghim nhiều lộ trình cùng lúc; danh sách ghim sắp theo `pinned_at DESC` và module `DASHBOARD` có thể quyết định số lượng hiển thị mặc định trên `/home` (VD: 3–4 thẻ kèm liên kết "Xem tất cả").
7. **Dữ liệu mẫu sẵn có từ `SETUP`:** Module `ROADMAPS` dựa vào dữ liệu lộ trình mẫu (`is_published = true` kèm các Deck và từ mẫu) được nạp sẵn qua `pnpm db:seed` ở module `SETUP` để hoạt động và kiểm thử ngay cả khi chưa dùng trang `/admin`.

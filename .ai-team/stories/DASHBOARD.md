# User Stories — Module DASHBOARD (Trang chủ Tổng quan & Đồng bộ Thanh tiêu đề)

## 1. Tóm tắt phạm vi module

Module **DASHBOARD** là lớp tích hợp giao diện trung tâm của **Personal Vocabulary App**, lắp ghép các widget, dữ liệu sống và lối tắt học tập từ các module nền (`AUTH`, `ROADMAPS`, `SRS_PRACTICE`, `GAMIFICATION`, `AI_GEN`) vào trang chủ `/home` và khung điều hướng chung (`components/layout/`) theo phong cách "vở ghi chép" (Notebook theme, Light/Dark mode, hoàn toàn phi thương mại):

- **Đồng bộ Thanh tiêu đề (Header) & Thanh điều hướng (Sidebar) (`components/layout/`):** Gắn dữ liệu sống vào các slot có sẵn từ `SETUP` gồm: đếm ngược ngày thi mục tiêu, chuỗi Streak hiện tại, số dư Xu, huy hiệu số từ đến hạn ôn SRS, ảnh đại diện & tên hiển thị an toàn (không lỗi `undefined`), nút chuyển Light/Dark mode và hiển thị mục `/admin` đúng phân quyền `ADMIN`.
- **Trang chủ tổng quan (`/home`, `components/dashboard/`):**
  - **Lời chào cá nhân hóa, Hình nền đang trang bị & Nhắc học:** Áp dụng `activeWallpaperUrl` (từ Cửa hàng hoặc ảnh tùy chỉnh) đảm bảo độ tương phản ở cả Light/Dark mode; hiển thị lời chào theo khung giờ, trạng thái giữ Streak hôm nay và thanh nhắc học khi quá `reminderTime` mà chưa học.
  - **Ôn tập nhanh SRS:** Hiển thị số từ đến hạn (`totalDueCount`), tóm tắt 6 cấp độ `Lv0–Lv5` và nút mở trực tiếp `SrsReviewModal` hoặc vào ôn ngay.
  - **Tiến độ học tập & Streak 7 ngày:** Tích hợp `LearningStatsCard` (Tổng từ, Đã thuộc, Đang học, Chưa thuộc, `%` tiến độ, Xu hôm nay) và `Streak7DaysWidget` từ `GAMIFICATION`.
  - **Lộ trình đã ghim:** Đưa các lộ trình người học đang ưu tiên (`pinnedOnly=true`) lên đầu trang chủ kèm thanh tiến độ `%`, nút học tiếp, nút ôn SRS toàn lộ trình và bỏ ghim nhanh.
  - **Lối tắt hành động nhanh:** Truy cập 1 chạm tới **Tạo từ bằng AI/OCR** (mở Modal AI ngay hoặc đi tới `/ai`), **Luyện tập ngay** (`/practice`), **Kho bộ từ** (`/decks`) và **Cửa hàng tự thưởng** (`/store`).
  - **Biểu đồ nhiệt 365 ngày & Hoạt động gần đây:** Tích hợp `ActivityHeatmap` (kiểu GitHub) và danh sách các phiên luyện tập gần nhất.
- **Trải nghiệm bền bỉ & Responsive:** Cô lập trạng thái loading/empty/error theo từng widget (một API lỗi không làm sập toàn trang), tự động làm mới dữ liệu khi quay lại `/home` sau phiên học/thay đổi cài đặt, và tối ưu hiển thị trên desktop/tablet/mobile.

---

## 2. Danh sách User Stories & Acceptance Criteria

### DASHBOARD-01: Đồng bộ dữ liệu sống trên Thanh tiêu đề (Header) & Thanh điều hướng (Sidebar)
**User Story:** Là người học cá nhân, tôi muốn thanh tiêu đề và thanh điều hướng trên mọi trang luôn hiển thị số liệu thực tế về ngày thi mục tiêu, chuỗi Streak, số Xu, số từ đến hạn SRS và hồ sơ của tôi, để nắm bắt trạng thái học tập tức thì ở bất kỳ đâu trong ứng dụng.

**Acceptance Criteria:**
- **AC1 (Hiển thị đồng bộ badge sống trên Header):**
  - **Given** người dùng đã đăng nhập và dữ liệu từ `GET /api/v1/users/me`, `GET /api/v1/gamification/dashboard`, `GET /api/v1/srs/summary` đã tải xong.
  - **When** người dùng mở bất kỳ trang nào trong nhóm `(dashboard)`.
  - **Then** Header hiển thị đầy đủ và chính xác:
    - **Đếm ngược kỳ thi:** `Còn N ngày` kèm tên kỳ thi (khi `examTargetDate > hôm nay`), `"Hôm nay là ngày thi!"` (khi bằng hôm nay), `"Đã qua N ngày"` (khi đã qua), hoặc nút gọn `"Đặt ngày thi"` (khi `null`); bấm vào điều hướng tới `/settings`.
    - **Streak badge:** số `currentStreak` hiệu lực cùng biểu tượng ngọn lửa (trạng thái sáng khi `studiedToday = true`, trạng thái nhắc nhẹ khi `studiedToday = false`).
    - **Coin badge:** số `coinBalance` hiện tại; bấm vào điều hướng tới `/store`.
    - **Hồ sơ người dùng:** `avatarUrl` (hoặc chữ cái viết tắt fallback) và `displayName` đã chuẩn hóa (tuyệt đối không hiện `"undefined"` hay `"null"`), cùng nút chuyển Light/Dark mode và menu đi tới `/settings` / Đăng xuất.
- **AC2 (Huy hiệu SRS & phân quyền mục Quản trị trên Sidebar):**
  - **Given** người dùng có `totalDueCount > 0` (hoặc `= 0`) và vai trò là `ADMIN` (hoặc `USER`).
  - **When** Sidebar được render.
  - **Then** khi `totalDueCount > 0`, mục điều hướng **Luyện tập** (hoặc nút Ôn SRS nhanh trên Header) hiển thị huy hiệu số từ đến hạn (hiển thị `99+` nếu `> 99`); khi `totalDueCount === 0` thì ẩn huy hiệu số; mục **Quản trị (`/admin`)** chỉ hiển thị khi `user.role === 'ADMIN'`.
- **AC3 (Hoàn toàn phi thương mại trên khung điều hướng):**
  - **Given** người dùng đang sử dụng bất kỳ tài khoản `USER` hay `ADMIN`.
  - **When** kiểm tra toàn bộ Header và Sidebar.
  - **Then** không tồn tại bất kỳ nút nâng cấp VIP/PRO, bảng giá, quảng cáo, thanh năng lượng hay liên kết thanh toán nào.

---

### DASHBOARD-02: Lời chào cá nhân hóa, Áp dụng Hình nền đang trang bị & Nhắc học trong ngày
**User Story:** Là người học cá nhân, tôi muốn trang chủ chào đón đúng tên của mình, hiển thị hình nền truyền cảm hứng mà tôi đã trang bị và nhắc tôi học kịp giờ mỗi ngày, để giữ động lực và không bị đứt chuỗi Streak.

**Acceptance Criteria:**
- **AC1 (Banner lời chào cá nhân hóa theo thời điểm & trạng thái học hôm nay):**
  - **Given** người dùng mở trang `/home` và đã tải hồ sơ + thống kê Gamification.
  - **When** banner đầu trang được render.
  - **Then** giao diện hiển thị lời chào theo khung giờ địa phương (`Chào buổi sáng` / `Chào buổi chiều` / `Chào buổi tối`) kèm `displayName` an toàn, ngày hiện tại và thông điệp động lực phù hợp (`"Hôm nay bạn đã ôn X từ — chuỗi Streak đang an toàn!"` khi `studiedToday = true`, hoặc `"Hôm nay bạn chưa học — hoàn thành 1 phiên để giữ Streak!"` khi `studiedToday = false`).
- **AC2 (Hiển thị Hình nền đang trang bị `activeWallpaperUrl` đảm bảo dễ đọc):**
  - **Given** người dùng đã trang bị một hình nền từ Cửa hàng hoặc tải ảnh tùy chỉnh (`users.activeWallpaperUrl != null`).
  - **When** trang `/home` (hoặc vùng banner/nền dashboard) được hiển thị ở cả Light mode và Dark mode.
  - **Then** hình nền được áp dụng mượt mà kèm lớp phủ mờ (overlay/scrim) bảo đảm độ tương phản rõ ràng cho toàn bộ chữ và thẻ nội dung phía trên; nếu `activeWallpaperUrl` là `null` hoặc đường dẫn ảnh lỗi tải (`onError`), giao diện tự động giữ nguyên nền "vở ghi chép" mặc định mà không vỡ bố cục.
- **AC3 (Banner nhắc học khi tới giờ `reminderTime` mà hôm nay chưa học):**
  - **Given** người dùng đã bật `reminderTime` (VD: `"20:00"`), thời điểm hiện tại trong ngày `>= reminderTime`, và `studiedToday = false`.
  - **When** người dùng ở trên `/home`.
  - **Then** một banner nhắc học gọn gàng xuất hiện với nút **"Ôn tập ngay"** (mở ôn SRS hoặc chuyển sang `/practice`) và nút đóng tạm trong ngày; banner tự ẩn ngay khi `studiedToday` chuyển sang `true` hoặc khi `reminderTime = null`.

---

### DASHBOARD-03: Khối Ôn tập nhanh SRS & Mở trực tiếp Modal Ôn tập SRS trên Trang chủ
**User Story:** Là người học áp dụng lặp lại ngắt quãng, tôi muốn nhìn thấy ngay số từ đến hạn ôn SRS và phân bổ các cấp độ `Lv0–Lv5` ngay trên Trang chủ để mở Modal Ôn tập SRS chỉ với một lần bấm.

**Acceptance Criteria:**
- **AC1 (Hiển thị số từ đến hạn và tóm tắt phân bổ `Lv0–Lv5`):**
  - **Given** người dùng mở `/home` và API `GET /api/v1/srs/summary` trả về dữ liệu phân bổ 6 cấp độ cùng `totalDueCount`.
  - **When** widget `SrsQuickReviewCard` được render.
  - **Then** widget hiển thị nổi bật tổng số từ đến hạn ôn (`totalDueCount`), thanh/nhóm chỉ báo gọn cho 6 cấp độ `Lv0` đến `Lv5` (`totalCount` và số từ đến hạn ở từng cấp), cùng nút hành động chính **"Ôn tập SRS ngay"**.
- **AC2 (Mở trực tiếp `SrsReviewModal` hoặc vào thẳng phiên ôn):**
  - **Given** người dùng đang xem widget Ôn tập nhanh SRS trên `/home` với `totalDueCount > 0`.
  - **When** người dùng bấm **"Ôn tập SRS ngay"** (hoặc bấm vào một cấp độ cụ thể `Lv0..Lv5`).
  - **Then** component `SrsReviewModal` tái sử dụng từ `components/srs/` mở ngay tại `/home` (với phạm vi mặc định toàn kho hoặc cấp độ vừa chọn), cho phép chọn chế độ luyện tập và bắt đầu ngay mà không cần rời khỏi `/home` trước; đồng thời có liên kết phụ đi thẳng tới `/practice?mode=srs`.
- **AC3 (Trạng thái đã ôn xong hết hoặc người học mới):**
  - **Given** `totalDueCount === 0` (đã ôn hết từ đến hạn hôm nay hoặc `totalTrackedWords === 0`).
  - **When** widget `SrsQuickReviewCard` được render.
  - **Then** giao diện hiển thị thông điệp tích cực (`"Tuyệt vời! Không còn từ nào đến hạn hôm nay"` khi đã có từ theo dõi, hoặc `"Bắt đầu học từ đầu tiên để kích hoạt lịch ôn SRS"` khi `totalTrackedWords === 0`), kèm nút mở `SrsReviewModal` để ôn sớm hoặc nút dẫn sang `/roadmaps` / `/decks`.

---

### DASHBOARD-04: Khối Thống kê Tổng quan Tiến độ học tập & Chuỗi Streak 7 ngày
**User Story:** Là người học muốn kiểm tra tiến độ mỗi ngày, tôi muốn thấy ngay tổng số từ, số từ đã thuộc/đang học/chưa học, tỷ lệ phần trăm hoàn thành, xu kiếm được hôm nay và bảng Streak 7 ngày trên Trang chủ, để đánh giá nhanh hiệu quả tự học của mình.

**Acceptance Criteria:**
- **AC1 (Tích hợp chính xác `LearningStatsCard` từ `GAMIFICATION`):**
  - **Given** `useGamificationDashboard()` trả về `{ stats, coins, streak }`.
  - **When** khối thống kê tổng quan được hiển thị trên `/home`.
  - **Then** giao diện hiển thị rõ ràng và khớp 100% số liệu API: `totalWords` (Tổng số từ), `masteredWords` (Đã thuộc), `learningWords` (Đang học), `unlearnedWords` (Chưa học), thanh/vòng tiến độ `progressPct%`, số dư xu `coins.balance` và `coins.earnedToday` (`+X xu hôm nay`).
- **AC2 (Tích hợp chính xác `Streak7DaysWidget` từ `GAMIFICATION`):**
  - **Given** `streak` chứa `currentStreak`, `longestStreak`, `nextMilestone` (`7` | `14` | `30` | `null`) và mảng `last7Days` đúng 7 ngày liên tiếp kết thúc ở hôm nay.
  - **When** khối Streak 7 ngày được render trên `/home`.
  - **Then** hiển thị đủ 7 ô ngày với nhãn thứ/ngày rõ ràng, đánh dấu nổi bật các ngày có `studied = true` và đánh dấu riêng ngày hôm nay, hiển thị kỷ lục `longestStreak` và khoảng cách tới mốc thưởng xu kế tiếp (`nextMilestone`).
- **AC3 (Xử lý an toàn với tài khoản mới chưa có dữ liệu):**
  - **Given** tài khoản mới có `totalWords = 0`, `currentStreak = 0`, `coins.balance = 0`.
  - **When** `/home` được hiển thị.
  - **Then** mọi chỉ số hiển thị sạch ở mức `0` và `0%` (tuyệt đối không xuất hiện `NaN%`, `Infinity` hay `undefined`), kèm gợi ý nhẹ bắt đầu thêm bộ từ hoặc chọn lộ trình.

---

### DASHBOARD-05: Khối Lộ trình đã ghim ở khu vực ưu tiên trên Trang chủ
**User Story:** Là người học đang theo đuổi 1 hoặc nhiều lộ trình ôn thi dài hạn, tôi muốn các lộ trình mình đã ghim xuất hiện ngay trên Trang chủ với tiến độ rõ ràng và nút vào học ngay, để không mất thời gian tìm lại trong danh sách lộ trình.

**Acceptance Criteria:**
- **AC1 (Hiển thị danh sách lộ trình đã ghim theo thứ tự ưu tiên):**
  - **Given** người dùng đã ghim ít nhất 1 lộ trình (`GET /api/v1/roadmaps?pinnedOnly=true` trả về danh sách sắp theo `pinnedAt DESC`).
  - **When** khối **Lộ trình đã ghim** trên `/home` được render (tái sử dụng `usePinnedRoadmaps` và card từ `components/roadmaps/`).
  - **Then** khối hiển thị tối đa **4 lộ trình** ghim gần nhất (kèm liên kết **"Xem tất cả (N)"** tới `/roadmaps` nếu có nhiều hơn 4); mỗi thẻ có đủ tiêu đề, danh mục/trình độ, thanh tiến độ `progressPct%` (`masteredWords / totalWords`), huy hiệu `dueCount` (nếu `> 0`) và 3 thao tác: **"Tiếp tục học"** (`/roadmap/[slug]`), **"Ôn SRS"** (`/practice?roadmapId=<id>&mode=srs`), và **"Bỏ ghim"**.
- **AC2 (Bỏ ghim trực tiếp ngay tại Trang chủ):**
  - **Given** người dùng đang xem một thẻ lộ trình đã ghim trên `/home`.
  - **When** người dùng bấm nút **"Bỏ ghim"** (`POST /api/v1/roadmaps/:id/pin`).
  - **Then** thẻ lộ trình đó được gỡ khỏi khối trên `/home` ngay lập tức sau khi API thành công và cache `['roadmaps']` được làm mới đồng bộ.
- **AC3 (Trạng thái rỗng khi chưa ghim lộ trình nào):**
  - **Given** `GET /api/v1/roadmaps?pinnedOnly=true` trả về mảng rỗng `[]`.
  - **When** khối **Lộ trình đã ghim** được render.
  - **Then** hiển thị thẻ trạng thái rỗng gọn gàng hướng dẫn người học chọn và ghim lộ trình mục tiêu kèm nút **"Khám phá Lộ trình"** điều hướng tới `/roadmaps`.

---

### DASHBOARD-06: Khu vực Lối tắt Hành động nhanh (Luyện tập, Tạo từ AI/OCR, Kho từ, Cửa hàng)
**User Story:** Là người học muốn bắt đầu ngay tác vụ mình cần sau khi mở ứng dụng, tôi muốn có thanh lối tắt hành động nhanh ngay trên Trang chủ để vào Luyện tập, mở Tạo từ bằng AI/OCR, quản lý Bộ từ hoặc ghé Cửa hàng chỉ bằng một lần bấm.

**Acceptance Criteria:**
- **AC1 (Đủ 4 lối tắt nghiệp vụ cốt lõi không thương mại hóa):**
  - **Given** người dùng đang ở trang `/home`.
  - **When** quan sát khu vực **Hành động nhanh** (`QuickActionsBar`).
  - **Then** hiển thị rõ ràng 4 nút/thẻ thao tác chính:
    1. **Luyện tập ngay** → điều hướng tới `/practice` (hoặc mở nhanh phiên học).
    2. **Tạo từ bằng AI / OCR** → mở trực tiếp **Modal AI Generator** tái sử dụng từ `components/ai/` (đủ 3 tab Chủ đề, Đọc hiểu, OCR) kèm liên kết mở trang đầy đủ `/ai`.
    3. **Bộ từ cá nhân** → điều hướng tới `/decks`.
    4. **Cửa hàng tự thưởng** → điều hướng tới `/store` (kèm hiển thị nhanh số dư xu hiện tại).
- **AC2 (Đồng bộ số liệu Trang chủ sau khi lưu từ từ Modal AI):**
  - **Given** người dùng mở Modal AI Generator từ lối tắt trên `/home`, tạo danh sách từ và lưu hàng loạt thành công vào một bộ từ cá nhân.
  - **When** đóng Modal AI quay lại `/home`.
  - **Then** cache `['gamification', 'dashboard']`, `['decks']` và `['words']` được tự động invalidate khiến chỉ số `totalWords` / `unlearnedWords` trên Trang chủ cập nhật ngay mà không cần tải lại trang.

---

### DASHBOARD-07: Biểu đồ nhiệt 365 ngày (Heatmap) & Danh sách Phiên luyện tập gần đây
**User Story:** Là người học theo đuổi sự đều đặn lâu dài, tôi muốn xem biểu đồ nhiệt hoạt động 365 ngày kiểu GitHub và danh sách các phiên luyện tập gần nhất ngay trên Trang chủ, để tự theo dõi nhịp học hàng ngày và kết quả các buổi ôn gần đây.

**Acceptance Criteria:**
- **AC1 (Tích hợp `ActivityHeatmap` 365 ngày trên `/home`):**
  - **Given** `useActivityHeatmap()` trả về dữ liệu 365 ngày gần nhất (hoặc theo năm `year` được chọn).
  - **When** khối **Biểu đồ hoạt động 365 ngày** được render trên `/home`.
  - **Then** hiển thị biểu đồ lưới tuần với 5 mức màu `intensity (0..4)` rõ nét trên cả Light/Dark mode, tổng kết số ngày có học và tổng số từ đã ôn, bộ chọn phạm vi (`365 ngày gần nhất` / theo năm), tooltip chi tiết ngày + số từ + thời gian + xu khi di chuột/chạm, và cuộn ngang mượt trên màn hình nhỏ.
- **AC2 (Hiển thị danh sách Phiên luyện tập gần đây):**
  - **Given** Frontend gọi `GET /api/v1/practice/history?page=1&limit=5` cho tài khoản hiện tại.
  - **When** khối **Hoạt động gần đây** (`RecentSessionsCard`) được render trên `/home`.
  - **Then** hiển thị tối đa **5 phiên học gần nhất** (sắp xếp mới nhất trước), mỗi dòng gồm tên chế độ học (`Flashcard`, `Quiz`, `Typing`, `Listening`, `Matching`, `Mixed/Arcade`), nguồn từ (tên Deck/Roadmap hoặc `Ôn tập SRS`), độ chính xác `%` (`correctWords / totalWords`), thời lượng (`mm:ss`), số xu nhận được (`+X xu`) và thời điểm hoàn thành, kèm liên kết **"Xem tất cả"** dẫn sang `/practice`.
- **AC3 (Trạng thái rỗng khi chưa hoàn thành phiên học nào):**
  - **Given** người dùng chưa có phiên học nào trong `practice_sessions`.
  - **When** khối **Hoạt động gần đây** được render.
  - **Then** hiển thị thông báo rỗng thân thiện ("Bạn chưa hoàn thành phiên luyện tập nào") kèm nút **"Bắt đầu phiên đầu tiên"** dẫn tới `/practice`.

---

### DASHBOARD-08: Xử lý độc lập trạng thái Tải / Lỗi từng Widget & Đồng bộ Cache toàn ứng dụng
**User Story:** Là người học sử dụng ứng dụng liên tục trong ngày, tôi muốn Trang chủ tải nhanh không bị chặn toàn màn hình nếu một API chậm hoặc lỗi tạm thời, và mọi số liệu luôn tự cập nhật mới nhất khi tôi quay lại Trang chủ.

**Acceptance Criteria:**
- **AC1 (Cô lập trạng thái Skeleton loading và Error fallback theo từng widget):**
  - **Given** trang `/home` tải song song 4 nguồn dữ liệu độc lập (`gamification/dashboard`, `srs/summary`, `roadmaps?pinnedOnly=true`, `gamification/heatmap`, `practice/history`).
  - **When** một nguồn đang tải chậm hoặc trả về lỗi HTTP `500`/lỗi mạng trong khi các nguồn khác thành công `200`.
  - **Then** các widget có dữ liệu vẫn hiển thị bình thường (không sập trang); riêng widget bị chậm hiển thị Skeleton đúng kích thước tránh giật layout (CLS), và widget bị lỗi hiển thị khung lỗi gọn kèm nút **"Thử lại"** chỉ gọi `refetch()` lại đúng truy vấn đó.
- **AC2 (Tự động đồng bộ khi quay lại `/home` hoặc sau thao tác ở module khác):**
  - **Given** người dùng vừa hoàn thành phiên luyện tập tại `/practice`, đổi Avatar/Hình nền tại `/store`, ghim lộ trình tại `/roadmaps`, hoặc đổi ngày thi/tên hiển thị tại `/settings`.
  - **When** người dùng quay lại `/home` (hoặc chuyển tab quay lại cửa sổ ứng dụng).
  - **Then** nhờ cấu hình TanStack Query (`staleTime` hợp lý + `refetchOnWindowFocus` + invalidation từ các module), toàn bộ số liệu trên Header và các widget `/home` phản ánh trạng thái mới nhất mà không cần nhấn F5.

---

### DASHBOARD-09: Bố cục Responsive đa thiết bị & Nhất quán Chủ đề Vở ghi chép (Light/Dark)
**User Story:** Là người học có thể mở ứng dụng trên màn hình desktop lớn, laptop nhỏ hoặc điện thoại di động vào cả ban ngày lẫn ban đêm, tôi muốn bố cục Trang chủ và thanh điều hướng tự thích ứng gọn gàng và dễ đọc ở mọi kích thước màn hình.

**Acceptance Criteria:**
- **AC1 (Bố cục lưới Responsive cho Desktop, Tablet và Mobile):**
  - **Given** người dùng mở `/home` ở các độ rộng màn hình `>= 1280px` (Desktop), `768px–1279px` (Tablet) và `< 768px` (Mobile).
  - **When** trình duyệt render trang `/home` và khung `(dashboard)/layout.tsx`.
  - **Then**
    - Trên Desktop: Sidebar cố định bên trái, nội dung `/home` sắp xếp theo lưới 2 cột hợp lý (phần trên: Banner chào + Ôn tập nhanh SRS + Thống kê & Streak 7 ngày; phần giữa: Lộ trình đã ghim + Lối tắt nhanh; phần dưới: Heatmap 365 ngày + Phiên học gần đây).
    - Trên Mobile (`< 768px`): Sidebar thu gọn thành nút mở Drawer, các thẻ trên `/home` xếp dọc 1 cột không tràn ngang trang (`no horizontal page overflow`), thanh Header rút gọn nhãn dài nhưng vẫn giữ rõ Streak, Xu, nút chuyển Theme và menu người dùng.
- **AC2 (Nhất quán Light/Dark mode & Hỗ trợ bàn phím):**
  - **Given** người dùng bật/tắt công tắc Light/Dark mode ngay trên Header khi đang đứng ở `/home`.
  - **When** giao diện chuyển chế độ màu.
  - **Then** toàn bộ thẻ widget, đường kẻ phong cách vở ghi chép, biểu đồ Heatmap, lớp phủ hình nền và thanh điều hướng đồng loạt đổi màu tức thì không bị chữ trùng màu nền; mọi nút hành động chính và hộp thoại (`SrsReviewModal`, Modal AI, Drawer mobile) đều hỗ trợ điều hướng bàn phím (`Tab`, `Enter`, `Escape`).

---

## 3. Business Rules & Giới hạn

1. **Nguyên tắc Kiến trúc — Chỉ tổng hợp ở tầng Frontend, không nhân bản nghiệp vụ Backend:**
   - Module `DASHBOARD` **không** tạo thêm bảng cơ sở dữ liệu hay viết lại logic tính SRS/Xu/Streak/Roadmap; toàn bộ dữ liệu đọc trực tiếp từ các API hiện có:
     - `GET /api/v1/users/me` (`AUTH`)
     - `GET /api/v1/gamification/dashboard` và `GET /api/v1/gamification/heatmap` (`GAMIFICATION`)
     - `GET /api/v1/srs/summary` (`SRS_PRACTICE`)
     - `GET /api/v1/roadmaps?pinnedOnly=true` và `POST /api/v1/roadmaps/:id/pin` (`ROADMAPS`)
     - `GET /api/v1/practice/history?page=1&limit=5` (`SRS_PRACTICE`)
   - Mọi chỉnh sửa mã nguồn của `DASHBOARD` chỉ giới hạn trong `website/apps/web/src/app/(dashboard)/home/page.tsx`, `website/apps/web/src/components/dashboard/*` và phần gắn dữ liệu sống của `website/apps/web/src/components/layout/*`.
2. **Bảo vệ truy cập & Dữ liệu cá nhân:**
   - Route `/home` nằm trong nhóm `(dashboard)`, bắt buộc người dùng đã xác thực; nếu chưa có phiên hợp lệ phải điều hướng về `/login`.
   - Mọi dữ liệu hiển thị trên Header và `/home` chỉ thuộc tài khoản đang đăng nhập (`@CurrentUser()` ở Backend); mục `/admin` trên Sidebar chỉ hiển thị cho `role === 'ADMIN'`.
3. **Quy tắc định dạng & Ngưỡng hiển thị trên giao diện:**
   - **Tên hiển thị:** Luôn qua hàm chuẩn hóa fallback (`displayName?.trim() || emailPrefix || 'Người học'`), cấm hiển thị `"undefined"` hoặc `"null"`.
   - **Đếm ngược kỳ thi:** So sánh theo ngày địa phương (`YYYY-MM-DD`, bỏ phần giờ) để tránh lệch 1 ngày do múi giờ; không bao giờ hiển thị số âm (`-3 ngày` phải đổi thành `"Đã qua 3 ngày"`).
   - **Huy hiệu số lượng trên Header/Sidebar:** `dueCount > 99` hiển thị `"99+"`; `dueCount === 0` ẩn huy hiệu số.
   - **Giới hạn số phần tử trên `/home` để giữ trang gọn và nhanh:**
     - Lộ trình đã ghim: hiển thị tối đa **4 thẻ** kèm nút `"Xem tất cả"` sang `/roadmaps`.
     - Phiên học gần đây: hiển thị tối đa **5 dòng** kèm nút `"Xem tất cả"` sang `/practice`.
   - **Phần trăm tiến độ:** Luôn nằm trong đoạn nguyên `0% – 100%`, không bao giờ hiển thị `NaN%`.
4. **Quy tắc Hình nền (`activeWallpaperUrl`) & Khả năng đọc (Readability):**
   - Khi có `activeWallpaperUrl`, bắt buộc áp dụng lớp phủ (overlay/backdrop) đủ tương phản theo theme hiện tại (`light` / `dark`) để văn bản và biểu đồ vẫn đạt độ dễ đọc cao.
   - Khi ảnh hình nền tải thất bại, tự động fallback im lặng về nền vở ghi chép mặc định mà không bật popup lỗi gây phiền.
5. **Quy tắc Nhắc học trên Dashboard:**
   - Kiểm tra điều kiện hiển thị banner nhắc học hoàn toàn phía client dựa trên `reminderTime` và `studiedToday`: chỉ hiện khi `reminderTime != null`, `nowTime >= reminderTime`, `studiedToday === false` và người dùng chưa nhấn đóng banner trong ngày hiện tại (lưu cờ tạm theo ngày `YYYY-MM-DD` trong `localStorage`).
6. **Tuyệt đối không thương mại hóa:**
   - Trang `/home` và khung Header/Sidebar không chứa banner nâng cấp VIP/PRO, bộ đếm giới hạn lượt AI, khóa bộ từ, quảng cáo hay liên kết thanh toán.

---

## 4. Ngoài phạm vi (Out of Scope)

- **Xây dựng API Backend mới hoặc tổng hợp 1 endpoint BFF `/dashboard` mới:** Không cần thiết ở quy mô cá nhân vì 5 endpoint chuyên biệt của các module đã rất nhẹ, có chỉ mục MySQL và cho phép TanStack Query cache/invalidate độc lập từng phần.
- **Triển khai nội bộ các màn hình nghiệp vụ chi tiết:** Chi tiết từng chế độ luyện tập (`/practice`), thuật toán SRS (`SRS_PRACTICE` & `PRACTICE_MODES`), CRUD thư mục/bộ từ (`/decks`, `/words`), quy trình xử lý Gemini AI/OCR (`/ai`), giao dịch mua/trang bị Cửa hàng (`/store`), cài đặt tài khoản (`/settings`) và quản trị CMS (`/admin`) — `DASHBOARD` chỉ **tích hợp, tái sử dụng component/hook và điều hướng** sang các module này.
- **Kéo-thả tùy biến vị trí widget (Customizable Drag-and-Drop Dashboard):** Bố cục `/home` được thiết kế tối ưu cố định và responsive cho thói quen học hàng ngày, không xây dựng hệ thống kéo-thả layout phức tạp ở bản MVP.
- **Bảng xếp hạng cộng đồng, tin tức xã hội hoặc thông báo đẩy nền (Service Worker Push):** Không thuộc phạm vi ứng dụng tự học cá nhân MVP.

---

## 5. Giả định

1. **Tái sử dụng trực tiếp component & hook đã chuẩn hóa ở các module phụ thuộc:** `DASHBOARD` giả định các module phụ thuộc xuất đúng các giao diện đã thống nhất trong story của họ:
   - `AUTH`: `auth.store`, `theme.store`, `useMe()` (`GET /users/me`).
   - `GAMIFICATION`: `useGamificationDashboard()`, `useActivityHeatmap()`, `LearningStatsCard`, `Streak7DaysWidget`, `ActivityHeatmap`.
   - `ROADMAPS`: `usePinnedRoadmaps()`, `useTogglePinRoadmap()` và component thẻ lộ trình đã ghim trong `components/roadmaps/`.
   - `SRS_PRACTICE`: `useSrsSummary()`, `usePracticeHistory()`, `SrsReviewModal` trong `components/srs/`.
   - `AI_GEN`: component Modal AI Generator trong `components/ai/`.
2. **Tải song song nhiều endpoint bằng TanStack Query thay vì gộp 1 API đơn:** Gọi song song các query nhỏ cho phép mỗi widget trên `/home` tự hiển thị ngay khi dữ liệu về (progressive rendering), tái dùng cache chung với `/roadmaps`, `/practice`, `/store` và cô lập lỗi tốt hơn.
3. **Phạm vi hiển thị Hình nền đang trang bị (`activeWallpaperUrl`):** `activeWallpaperUrl` được áp dụng làm nền cho vùng đầu trang (Hero Banner) hoặc nền tổng thể có lớp phủ mờ của không gian `(dashboard)` với thẻ nội dung (Card) giữ nền giấy đặc/bán trong suốt để đảm bảo tính thẩm mỹ của phong cách "vở ghi chép" và không gây rối mắt khi đọc biểu đồ.
4. **Ngưỡng hiển thị mặc định trên `/home`:** Chốt hiển thị tối đa **4 lộ trình đã ghim** và **5 phiên luyện tập gần đây** trên `/home` nhằm giữ chiều cao trang cân đối (tránh cuộn quá dài), đồng thời luôn có liên kết xem đầy đủ sang `/roadmaps` và `/practice`.
5. **Mở Modal AI trực tiếp từ `/home` (với fallback điều hướng `/ai`):** Nút lối tắt **"Tạo từ bằng AI / OCR"** trên `/home` ưu tiên mở trực tiếp Modal AI Generator dùng chung (giống trên `/words`) để người học tạo & lưu từ nhanh không mất ngữ cảnh, đồng thời cung cấp liên kết mở toàn trang `/ai` cho các bài đọc dài hoặc OCR nhiều tài liệu.
6. **Cấu hình độ tươi dữ liệu (`staleTime`):** Các truy vấn hiển thị badge sống trên Header (`users/me`, `gamification/dashboard`, `srs/summary`) sử dụng `staleTime` ngắn (VD: `30 giây`) kết hợp `refetchOnWindowFocus: true` để cân bằng giữa tốc độ chuyển trang mượt và độ cập nhật tức thời.

# User Stories — Module GAMIFICATION (Xu, Streak, Heatmap & Cửa hàng tự thưởng)

## 1. Tóm tắt phạm vi module

Module **GAMIFICATION** chịu trách nhiệm tạo động lực và duy trì thói quen tự học từ vựng hàng ngày trong **Personal Vocabulary App** (hoàn toàn phi thương mại — không nạp tiền, không VIP/PRO, không quảng cáo):

- **Hệ thống Xu & Sổ cái minh bạch (`coin_transactions`, `users.coin_balance`):** Tự động lắng nghe sự kiện `practice.completed` từ `SRS_PRACTICE` (thực thi đồng bộ qua `@OnEvent('practice.completed')` với `emitAsync`), tính thưởng xu theo 6 chế độ luyện tập, cộng thưởng mốc Streak (7/14/30 ngày) và ghi sổ cái an toàn trong MySQL Transaction (chống cộng trùng).
- **Chuỗi ngày học (Streak) & Nhật ký hoạt động (`daily_activity_logs`):** Tự động ghi nhận số từ đã ôn, số phiên hoàn thành, thời gian học và xu kiếm được theo từng ngày; cập nhật `current_streak`, `longest_streak`, `last_study_date`; cung cấp API tổng quan tiến độ + Streak 7 ngày (`GET /api/v1/gamification/dashboard`) và biểu đồ nhiệt 365 ngày kiểu GitHub (`GET /api/v1/gamification/heatmap`).
- **Cửa hàng tự thưởng (`/store`, `/api/v1/store/*`):** Duyệt danh mục vật phẩm (`AVATAR`, `WALLPAPER`, `SPECIAL`), đổi vật phẩm bằng xu học tập trong MySQL Transaction, trang bị/gỡ trang bị Avatar & Hình nền, đồng thời hỗ trợ **tải lên ảnh đại diện / hình nền tùy chỉnh** miễn phí và xem lịch sử biến động xu.
- **Tích hợp liên module:** Định nghĩa kiểu dữ liệu dùng chung tại `packages/shared/src/modules/gamification.types.ts`, API client & React Query hooks tại `features/gamification/`, và bộ component tái sử dụng (`Stats`, `Streak 7 ngày`, `Heatmap 365 ngày`, `StoreGrid`) tại `components/gamification/` sẵn sàng cho trang `/home` (`DASHBOARD`) và thanh tiêu đề.

---

## 2. Danh sách User Stories & Acceptance Criteria

### GAMIFICATION-01: Cộng xu tự động & ghi sổ cái khi hoàn thành phiên học (`practice.completed`)
**User Story:** Là người học cá nhân, tôi muốn được hệ thống tự động cộng đúng số xu thưởng ngay khi hoàn thành một phiên luyện tập và lưu lại lịch sử sổ cái rõ ràng, để thấy thành quả học tập tức thì sau mỗi lần ôn từ.

**Acceptance Criteria:**
- **AC1 (Cộng xu đúng theo chế độ luyện tập qua `emitAsync`):**
  - **Given** người dùng hoàn thành phiên học hợp lệ (`wordsReviewed > 0`) ở một trong 6 chế độ (`FLASHCARD`, `QUIZ`, `TYPING`, `MATCHING`, `LISTENING`, `MIXED_ARCADE`) và `PracticeService` phát sự kiện `practice.completed` (`PracticeCompletedEvent`).
  - **When** `GamificationService` xử lý `@OnEvent('practice.completed')` trong một MySQL Transaction (`InnoDB`).
  - **Then** hệ thống cộng số xu cơ bản chuẩn theo chế độ (`FLASHCARD: +5`, `QUIZ: +10`, `TYPING: +10`, `MATCHING: +10`, `LISTENING: +15`, `MIXED_ARCADE: +20`), tăng `users.coin_balance`, ghi 1 bản ghi vào `coin_transactions` (`amount`, `reason = 'PRACTICE_REWARD'`, `reference_id = sessionId`, `balance_after`), và trả về đồng bộ `{ coinsEarned, baseCoins, streakBonusCoins, newBalance, newStreak, longestStreak }` để API kết thúc phiên trả ngay về Frontend.
- **AC2 (Chống cộng trùng xu cho cùng một phiên học — Idempotency):**
  - **Given** đã tồn tại bản ghi `coin_transactions` với `(user_id, reason = 'PRACTICE_REWARD', reference_id = sessionId)`.
  - **When** sự kiện `practice.completed` với cùng `sessionId` bị phát lặp lại.
  - **Then** hệ thống không cộng thêm xu, không tạo thêm giao dịch trùng lặp, không cộng dồn lại `daily_activity_logs`, và trả về số dư + streak hiện tại an toàn.
- **AC3 (Phiên học rỗng không phát sinh thưởng):**
  - **Given** sự kiện `practice.completed` được phát với `wordsReviewed <= 0`.
  - **When** `GamificationService` tiếp nhận sự kiện.
  - **Then** hệ thống không cộng xu (`coinsEarned = 0`), không ghi `coin_transactions`, và không tăng Streak.

---

### GAMIFICATION-02: Cập nhật chuỗi ngày học (Streak), nhật ký ngày & thưởng mốc Streak
**User Story:** Là người học muốn xây dựng kỷ luật học tiếng Anh mỗi ngày, tôi muốn hệ thống tự động cập nhật chuỗi ngày học liên tục, cộng dồn nhật ký hoạt động trong ngày và thưởng thêm xu khi chạm các mốc 7, 14, 30 ngày, để có thêm động lực duy trì thói quen.

**Acceptance Criteria:**
- **AC1 (Tăng Streak khi học liên tiếp & giữ nguyên khi học nhiều phiên cùng ngày):**
  - **Given** người dùng hoàn thành phiên học hợp lệ (`wordsReviewed > 0`) vào ngày hiện tại `today` (chuẩn hóa theo múi giờ cấu hình `APP_TIMEZONE`).
  - **When** `GamificationService` cập nhật trạng thái Streak của `users` trong cùng transaction với cộng xu.
  - **Then**:
    - Nếu `last_study_date === null` hoặc `last_study_date < yesterday`: đặt `current_streak = 1`.
    - Nếu `last_study_date === yesterday`: tăng `current_streak = current_streak + 1`.
    - Nếu `last_study_date === today`: giữ nguyên `current_streak` (không tăng gấp đôi trong cùng một ngày).
    - Luôn cập nhật `longest_streak = Math.max(longest_streak, current_streak)` và `last_study_date = today`.
- **AC2 (Cộng dồn nhật ký hoạt động ngày trong `daily_activity_logs`):**
  - **Given** người dùng hoàn thành phiên học với `wordsReviewed`, `durationSeconds` và nhận tổng `coinsEarned`.
  - **When** xử lý sự kiện `practice.completed`.
  - **Then** hệ thống upsert bản ghi theo khóa duy nhất `(user_id, activity_date = today)` trong `daily_activity_logs`: tạo mới nếu chưa có hoặc cộng dồn `words_reviewed += wordsReviewed`, `sessions_completed += 1`, `study_seconds += durationSeconds`, `coins_earned += coinsEarned`.
- **AC3 (Thưởng xu mốc Streak 7 / 14 / 30 ngày đúng 1 lần mỗi mốc):**
  - **Given** phiên học vừa làm `current_streak` tăng lần đầu trong ngày chạm mốc `7`, `14`, hoặc `30`.
  - **When** hệ thống kiểm tra mốc thưởng Streak.
  - **Then** hệ thống cộng thêm thưởng tương ứng (`7 ngày: +30 xu`, `14 ngày: +70 xu`, `30 ngày: +150 xu`), ghi thêm 1 bản ghi riêng vào `coin_transactions` với `reason = 'STREAK_BONUS'` và `reference_id = 'streak:<YYYY-MM-DD>:<milestone>'`; các phiên học tiếp theo trong cùng ngày không nhận lại thưởng mốc này.

---

### GAMIFICATION-03: Thống kê tổng quan tiến độ học tập & Streak 7 ngày (`GET /gamification/dashboard`)
**User Story:** Là người học cá nhân, tôi muốn xem nhanh tổng số từ vựng, số từ đã thuộc/chưa thuộc, tỷ lệ tiến độ `%`, số xu hiện có và lịch Streak 7 ngày gần nhất, để nắm bắt ngay tình hình học tập của mình mỗi khi mở ứng dụng.

**Acceptance Criteria:**
- **AC1 (Trả về đầy đủ chỉ số tổng quan & chuỗi 7 ngày):**
  - **Given** người dùng đã đăng nhập và có dữ liệu từ vựng + nhật ký hoạt động.
  - **When** Frontend gọi `GET /api/v1/gamification/dashboard`.
  - **Then** API trả về `200` theo chuẩn `{ success: true, data: { ... } }` gồm:
    - `stats`: `totalWords`, `masteredWords`, `learningWords`, `unlearnedWords`, `progressPct` (`0..100`).
    - `coins`: `balance`, `earnedToday`.
    - `streak`: `currentStreak`, `longestStreak`, `lastStudyDate`, `studiedToday` (`boolean`), `nextMilestone` (`7` | `14` | `30` | `null`), và mảng `last7Days` đúng 7 ngày dương lịch liên tiếp kết thúc bằng `today` (mỗi ngày gồm `date`, `dayOfWeek`, `studied`, `wordsReviewed`, `sessionsCompleted`, `coinsEarned`).
- **AC2 (Hiển thị chính xác khi bị đứt Streak hoặc chưa có từ nào):**
  - **Given** người dùng có `last_study_date < yesterday` (đã bỏ lỡ ít nhất 1 ngày) hoặc chưa có từ vựng nào (`totalWords = 0`).
  - **When** gọi `GET /api/v1/gamification/dashboard`.
  - **Then** `streak.currentStreak` trả về `0` (trạng thái hiệu lực hiện tại) trong khi `streak.longestStreak` vẫn giữ kỷ lục cũ; khi `totalWords = 0` thì `progressPct = 0` (không lỗi chia cho 0 hay `NaN%`).
- **AC3 (Yêu cầu xác thực & cô lập dữ liệu):**
  - **Given** request không có JWT hợp lệ hoặc có 2 tài khoản khác nhau trong DB.
  - **When** gọi `GET /api/v1/gamification/dashboard`.
  - **Then** request không hợp lệ nhận `401 Unauthorized`; người dùng đã đăng nhập chỉ nhận số liệu thuộc `userId` của chính mình.

---

### GAMIFICATION-04: Biểu đồ nhiệt hoạt động 365 ngày kiểu GitHub (`GET /gamification/heatmap`)
**User Story:** Là người học theo đuổi mục tiêu dài hạn, tôi muốn xem biểu đồ nhiệt hoạt động học tập trong 365 ngày theo phong cách GitHub kèm chi tiết từng ngày khi di chuột, để nhìn thấy rõ sự đều đặn của bản thân suốt cả năm.

**Acceptance Criteria:**
- **AC1 (Trả về đầy đủ dữ liệu 365 ngày liên tục):**
  - **Given** người dùng đã đăng nhập và có một số bản ghi rải rác trong `daily_activity_logs`.
  - **When** gọi `GET /api/v1/gamification/heatmap` (mặc định 365 ngày gần nhất kết thúc ở `today`; hỗ trợ tùy chọn `?year=YYYY`).
  - **Then** API trả về `200` gồm mảng `days` đủ 365 ngày (hoặc 366 ngày nếu chọn năm nhuận) sắp xếp tăng dần theo `date`, tự điền `0` cho ngày chưa học, mỗi ngày gồm `{ date, wordsReviewed, sessionsCompleted, studySeconds, coinsEarned, intensity }` (với `intensity` thuộc `0..4`), kèm `summary` (`totalActiveDays`, `totalWordsReviewed`, `totalSessions`, `totalStudySeconds`).
- **AC2 (Phân mức cường độ màu `intensity` nhất quán):**
  - **Given** các ngày trong `daily_activity_logs` có `words_reviewed` lần lượt là `0`, `5`, `15`, `35`, `60`.
  - **When** API tính toán trường `intensity`.
  - **Then** kết quả tương ứng là `0` (`0` từ), `1` (`1–9` từ), `2` (`10–24` từ), `3` (`25–49` từ), `4` (`>= 50` từ) — ngày có `sessions_completed > 0` nhưng `words_reviewed = 0` (nếu có từ dữ liệu nhập) vẫn tối thiểu không gây lỗi biên.
- **AC3 (Hiển thị trực quan & tương tác trên giao diện):**
  - **Given** component `ActivityHeatmap` nhận dữ liệu từ `useActivityHeatmap`.
  - **When** người dùng xem biểu đồ trên cả Light mode và Dark mode rồi di chuột/chạm vào bất kỳ ô ngày nào.
  - **Then** lưới 52–53 cột tuần hiển thị 5 sắc độ rõ ràng kèm chú giải "Ít → Nhiều", nhãn tháng/thứ và tooltip hiển thị đúng ngày (`DD/MM/YYYY`), số từ đã ôn, thời gian học và số xu kiếm được; hỗ trợ cuộn ngang mượt trên màn hình nhỏ.

---

### GAMIFICATION-05: Xem danh mục vật phẩm Cửa hàng tự thưởng (`/store`, `GET /store/items`)
**User Story:** Là người học cá nhân, tôi muốn duyệt danh sách Avatar, Hình nền truyền cảm hứng và Vật phẩm đặc biệt trong Cửa hàng kèm giá xu và trạng thái sở hữu, để đặt mục tiêu tích xu và tự thưởng cho bản thân.

**Acceptance Criteria:**
- **AC1 (Tải danh sách vật phẩm đang kích hoạt kèm trạng thái sở hữu):**
  - **Given** bảng `store_items` có các vật phẩm với `is_active = true` và `is_active = false`, trong đó người dùng đã sở hữu và trang bị một số vật phẩm trong `user_store_items`.
  - **When** người dùng mở trang `/store` và gọi `GET /api/v1/store/items` (có thể truyền `?type=AVATAR|WALLPAPER|SPECIAL`).
  - **Then** API trả về `200` chỉ gồm các vật phẩm `is_active = true` (khớp `type` nếu có lọc), kèm `coinBalance` hiện tại của user và mỗi vật phẩm có đủ `id`, `type`, `name`, `description`, `imageUrl`, `priceCoins`, `isOwned`, `isEquipped`, `purchasedAt`, `canAfford`.
- **AC2 (Lọc theo tab danh mục & không có yếu tố thương mại hóa):**
  - **Given** người dùng đang ở trang `/store`.
  - **When** người dùng chuyển giữa các tab **"Tất cả"**, **"Avatar"**, **"Hình nền"**, **"Đặc biệt"** và **"Tùy chỉnh"**.
  - **Then** danh sách lọc mượt theo đúng loại vật phẩm, hiển thị rõ số dư xu hiện có, xem trước Avatar & Hình nền đang dùng, và **tuyệt đối không** có giá tiền thật (VND/USD), cổng thanh toán QR hay nút nâng cấp VIP/PRO.
- **AC3 (Trạng thái đang tải, rỗng và lỗi):**
  - **Given** người dùng mở `/store`.
  - **When** API đang tải, hoặc danh mục chưa có vật phẩm nào, hoặc API gặp lỗi.
  - **Then** UI hiển thị Skeleton khi tải, thông báo danh mục trống thân thiện khi không có vật phẩm, hoặc thông báo lỗi kèm nút "Thử lại".

---

### GAMIFICATION-06: Đổi vật phẩm bằng xu học tập (`POST /store/items/:id/purchase`)
**User Story:** Là người học đã tích lũy đủ xu từ quá trình ôn từ, tôi muốn dùng xu đổi lấy Avatar, Hình nền hoặc Vật phẩm đặc biệt trong Cửa hàng một cách an toàn, để nhận phần thưởng xứng đáng cho công sức học tập.

**Acceptance Criteria:**
- **AC1 (Mua vật phẩm thành công trong MySQL Transaction):**
  - **Given** vật phẩm `:id` tồn tại, có `is_active = true`, người dùng chưa sở hữu và có `users.coin_balance >= item.price_coins`.
  - **When** người dùng xác nhận đổi vật phẩm trên hộp thoại xác nhận và gửi `POST /api/v1/store/items/:id/purchase`.
  - **Then** trong 1 MySQL Transaction nguyên tử:
    1. Trừ `users.coin_balance` đi `price_coins` với điều kiện bảo vệ `coin_balance >= price_coins` (chống trừ âm khi gửi đồng thời nhiều request).
    2. Chèn bản ghi mới vào `user_store_items` (`is_equipped = false`, `purchased_at = NOW()`).
    3. Ghi sổ cái `coin_transactions` với `amount = -price_coins`, `reason = 'STORE_PURCHASE'`, `reference_id = String(item.id)`, `balance_after`.
    4. Trả về `200` (hoặc `201`) gồm `{ item, newBalance, transaction }`; UI cập nhật ngay số dư xu mới và chuyển nút sang **"Trang bị"**.
- **AC2 (Từ chối khi không đủ xu):**
  - **Given** `users.coin_balance < item.price_coins`.
  - **When** gửi `POST /api/v1/store/items/:id/purchase`.
  - **Then** API trả về `400 Bad Request` với mã lỗi `INSUFFICIENT_COINS` và thông báo rõ số xu còn thiếu; số dư xu và `user_store_items` không thay đổi.
- **AC3 (Từ chối mua trùng hoặc vật phẩm không khả dụng):**
  - **Given** người dùng đã sở hữu vật phẩm `:id` (tồn tại bản ghi `user_store_items`), hoặc vật phẩm `:id` không tồn tại / có `is_active = false`.
  - **When** gửi `POST /api/v1/store/items/:id/purchase`.
  - **Then** API lần lượt trả về `409 Conflict` (`ITEM_ALREADY_OWNED`) hoặc `404 Not Found` (`STORE_ITEM_NOT_FOUND`), không trừ xu và không ghi `coin_transactions`.

---

### GAMIFICATION-07: Trang bị & gỡ trang bị Avatar / Hình nền đã mở khóa (`POST /store/items/:id/equip`)
**User Story:** Là người học đã mở khóa các Avatar và Hình nền trong Cửa hàng, tôi muốn chuyển đổi trang bị nhanh giữa các vật phẩm đã sở hữu (hoặc đưa hình nền về mặc định), để làm mới không gian học tập bất cứ lúc nào.

**Acceptance Criteria:**
- **AC1 (Trang bị Avatar hoặc Hình nền đã sở hữu):**
  - **Given** người dùng đã sở hữu vật phẩm `:id` thuộc loại `AVATAR` hoặc `WALLPAPER` trong `user_store_items`.
  - **When** người dùng bấm nút **"Trang bị"** (`POST /api/v1/store/items/:id/equip`).
  - **Then** trong 1 MySQL Transaction: đặt `is_equipped = false` cho mọi vật phẩm khác cùng `type` của user trong `user_store_items`, đặt `is_equipped = true` cho vật phẩm `:id`, đồng thời cập nhật `users.avatar_url = item.image_url` (nếu `AVATAR`) hoặc `users.active_wallpaper_url = item.image_url` (nếu `WALLPAPER`); trả về `200` kèm `{ item, avatarUrl, activeWallpaperUrl }`, và UI đồng bộ ngay Avatar trên Header/Sidebar cùng Hình nền đang áp dụng.
- **AC2 (Trang bị vật phẩm loại `SPECIAL`):**
  - **Given** người dùng sở hữu vật phẩm `:id` thuộc loại `SPECIAL`.
  - **When** gọi `POST /api/v1/store/items/:id/equip`.
  - **Then** hệ thống chuyển `is_equipped = true` cho vật phẩm `SPECIAL` đó (và `false` cho các `SPECIAL` khác nếu chỉ chọn 1), không ghi đè `users.avatar_url` hay `users.active_wallpaper_url`, trả về `200`.
- **AC3 (Gỡ hình nền về giao diện mặc định):**
  - **Given** người dùng đang trang bị một hình nền (từ Cửa hàng hoặc ảnh tải lên).
  - **When** người dùng bấm **"Về hình nền mặc định"** (`DELETE /api/v1/store/wallpaper`).
  - **Then** Backend đặt `users.active_wallpaper_url = null` và đặt `is_equipped = false` cho tất cả vật phẩm `WALLPAPER` của user trong `user_store_items`, trả về `200`, giao diện trở về nền vở ghi chép mặc định.
- **AC4 (Từ chối trang bị vật phẩm chưa sở hữu):**
  - **Given** người dùng chưa mua vật phẩm `:id` hoặc vật phẩm không tồn tại.
  - **When** gọi `POST /api/v1/store/items/:id/equip`.
  - **Then** API trả về `403 Forbidden` (`ITEM_NOT_OWNED`) hoặc `404 Not Found` và không thay đổi trạng thái trang bị hiện tại.

---

### GAMIFICATION-08: Tải lên ảnh đại diện & hình nền tùy chỉnh tại Cửa hàng (`/store`)
**User Story:** Là người học cá nhân muốn cá nhân hóa góc học tập bằng ảnh mục tiêu riêng (ảnh trường đại học mơ ước, bảng mục tiêu, avatar cá nhân), tôi muốn tải ảnh từ máy tính lên ngay tại trang Cửa hàng mà không mất xu, để tăng cảm hứng học tập mỗi ngày.

**Acceptance Criteria:**
- **AC1 (Tải lên và áp dụng Avatar tùy chỉnh):**
  - **Given** người dùng đang ở tab **"Tùy chỉnh"** trên trang `/store` và chọn tệp ảnh hợp lệ (`JPG`, `PNG`, `WEBP`, dung lượng `<= 2 MB`).
  - **When** người dùng gửi `POST /api/v1/store/custom-media` với `type = 'AVATAR'` và tệp ảnh (`multipart/form-data`).
  - **Then** Backend xác thực MIME type và kích thước, lưu tệp bằng tên ngẫu nhiên an toàn vào `website/uploads/avatars/`, cập nhật `users.avatar_url = '/uploads/avatars/<filename>'`, đặt `is_equipped = false` cho các vật phẩm `AVATAR` trong `user_store_items` (trừ `0` xu), trả về `200` và hiển thị ngay ảnh mới trên toàn giao diện.
- **AC2 (Tải lên và áp dụng Hình nền tùy chỉnh):**
  - **Given** người dùng chọn tệp ảnh hình nền hợp lệ (`JPG`, `PNG`, `WEBP`, dung lượng `<= 5 MB`).
  - **When** gửi `POST /api/v1/store/custom-media` với `type = 'WALLPAPER'` và tệp ảnh.
  - **Then** Backend lưu tệp vào `website/uploads/wallpapers/`, cập nhật `users.active_wallpaper_url = '/uploads/wallpapers/<filename>'`, đặt `is_equipped = false` cho các vật phẩm `WALLPAPER` trong `user_store_items` (trừ `0` xu), trả về `200` và áp dụng ngay hình nền mới.
- **AC3 (Từ chối tệp sai định dạng hoặc vượt dung lượng):**
  - **Given** người dùng tải lên tệp không phải ảnh cho phép (VD: `.svg`, `.gif`, `.pdf`, `.exe`), sai `type`, hoặc vượt giới hạn dung lượng (`> 2 MB` cho Avatar, `> 5 MB` cho Hình nền).
  - **When** gửi `POST /api/v1/store/custom-media`.
  - **Then** API từ chối với `400 Bad Request` kèm thông báo cụ thể, không lưu tệp lên đĩa và giữ nguyên ảnh hiện tại.

---

### GAMIFICATION-09: Xem lịch sử biến động xu (`GET /gamification/transactions`)
**User Story:** Là người học cá nhân, tôi muốn xem lại lịch sử cộng thưởng xu và chi tiêu đổi vật phẩm trong sổ cái tài khoản, để kiểm tra minh bạch mọi thay đổi số dư xu của mình.

**Acceptance Criteria:**
- **AC1 (Liệt kê lịch sử giao dịch xu có phân trang):**
  - **Given** người dùng có các bản ghi trong `coin_transactions` với nhiều lý do khác nhau (`PRACTICE_REWARD`, `STREAK_BONUS`, `STORE_PURCHASE`, `ADMIN_ADJUST`).
  - **When** người dùng mở mục **"Lịch sử xu"** trên `/store` và gọi `GET /api/v1/gamification/transactions?page=1&limit=20`.
  - **Then** API trả về `200` theo chuẩn `{ success: true, data: [...], meta: { page, limit, total } }`, sắp xếp mới nhất trước (`created_at DESC, id DESC`), mỗi dòng gồm `id`, `amount`, `reason`, `referenceId`, `balanceAfter`, `createdAt`.
- **AC2 (Lọc lịch sử theo loại giao dịch):**
  - **Given** người dùng chọn lọc theo `?reason=STORE_PURCHASE` hoặc `?reason=PRACTICE_REWARD`.
  - **When** API thực thi truy vấn.
  - **Then** kết quả chỉ trả về các giao dịch thuộc đúng `reason` đã chọn của người dùng hiện tại với `meta.total` chính xác.
- **AC3 (Hiển thị trực quan trên giao diện):**
  - **Given** danh sách giao dịch được hiển thị trên UI.
  - **When** giao dịch có `amount > 0` hoặc `amount < 0`.
  - **Then** UI hiển thị rõ nhãn tiếng Việt theo `reason` (VD: "Thưởng luyện tập", "Thưởng mốc Streak", "Đổi vật phẩm Cửa hàng", "Điều chỉnh quản trị"), phân biệt màu số xu cộng (`+`) / trừ (`-`), kèm số dư sau giao dịch và thời gian.

---

### GAMIFICATION-10: Cung cấp bộ Widget & Hook tái sử dụng cho Trang chủ (`/home`) và Thanh tiêu đề
**User Story:** Là người học muốn theo dõi số xu, chuỗi Streak 7 ngày, thống kê tiến độ và biểu đồ nhiệt 365 ngày ngay trên Trang chủ mà không phải chuyển nhiều trang, tôi muốn các khối hiển thị Gamification luôn đồng bộ tức thì sau mỗi phiên học hoặc lần đổi vật phẩm.

**Acceptance Criteria:**
- **AC1 (Export đầy đủ kiểu dữ liệu, hooks và components chuẩn kiến trúc):**
  - **Given** module `DASHBOARD` cần ghép các widget Gamification lên `/home` và đồng bộ badge Xu/Streak trên Header.
  - **When** import từ `@vocab/shared` (`gamification.types.ts`), `features/gamification/` (`useGamificationDashboard`, `useActivityHeatmap`, `useStoreItems`, `usePurchaseStoreItem`, `useEquipStoreItem`, `useCustomMediaUpload`, `useCoinTransactions`) và `components/gamification/` (`LearningStatsCard`, `Streak7DaysWidget`, `ActivityHeatmap`, `StoreGrid`).
  - **Then** tất cả component render độc lập với phong cách vở ghi chép (Notebook theme), hỗ trợ đầy đủ Light/Dark mode, responsive desktop/mobile và tự quản lý trạng thái loading/empty/error.
- **AC2 (Đồng bộ cache sau khi đổi vật phẩm hoặc cập nhật hình nền/avatar):**
  - **Given** người dùng vừa đổi vật phẩm, trang bị Avatar/Hình nền hoặc tải ảnh tùy chỉnh thành công trên `/store`.
  - **When** mutation hoàn tất.
  - **Then** các React Query key liên quan (`['store', 'items']`, `['gamification', 'dashboard']`, `['gamification', 'transactions']`, `['auth', 'me']`) được invalidate và `auth.store` cập nhật ngay `coinBalance`, `avatarUrl`, `activeWallpaperUrl` giúp Header và `/home` hiển thị số liệu mới nhất mà không cần tải lại trang.

---

## 3. Business Rules & Giới hạn

1. **Quy ước thưởng Xu theo chế độ luyện tập (`PRACTICE_REWARD`):**
   - `FLASHCARD`: **+5 xu**
   - `QUIZ`: **+10 xu**
   - `TYPING`: **+10 xu**
   - `MATCHING`: **+10 xu**
   - `LISTENING`: **+15 xu**
   - `MIXED_ARCADE`: **+20 xu**
   - Chỉ cộng thưởng khi phiên học có `wordsReviewed >= 1`. Đánh dấu "Đã thuộc" thủ công trong module `VOCAB` **không** cộng xu và **không** tính Streak/Heatmap.
   - Nguồn sự thật tính xu nằm hoàn toàn ở Backend (`GamificationService` xử lý sự kiện nội bộ `practice.completed`); tuyệt đối không mở endpoint công khai cho client tự cộng xu.
2. **Quy ước Streak & Thưởng mốc Streak (`STREAK_BONUS`):**
   - Ngày học `activity_date` (`YYYY-MM-DD`) được chuẩn hóa theo múi giờ ứng dụng `APP_TIMEZONE` (mặc định `Asia/Ho_Chi_Minh`, UTC+7).
   - Mỗi ngày học có ít nhất 1 phiên hoàn thành hợp lệ (`wordsReviewed >= 1`) được tính là 1 ngày có học (`studied = true`).
   - Nếu `last_study_date === yesterday` → `current_streak += 1`; nếu `last_study_date === today` → giữ nguyên; nếu `last_study_date < yesterday` hoặc `null` → `current_streak = 1`.
   - Khi `current_streak` vừa đạt mốc lần đầu trong ngày: **7 ngày (`+30 xu`)**, **14 ngày (`+70 xu`)**, **30 ngày (`+150 xu`)**. Mỗi mốc chỉ được thưởng 1 lần trong cùng ngày (chống trùng qua `reference_id = 'streak:<YYYY-MM-DD>:<milestone>'`).
   - Khi đọc `GET /gamification/dashboard`, nếu `last_study_date < yesterday` thì `currentStreak` hiệu lực trả về `0` (nhưng `longestStreak` giữ nguyên).
3. **Quy ước Sổ cái & Toàn vẹn giao dịch MySQL (ACID):**
   - Mọi thay đổi trên `users.coin_balance` phải chạy trong MySQL `InnoDB` transaction và luôn đi kèm 1 bản ghi tương ứng trong `coin_transactions` có `balance_after` chính xác.
   - Khi mua vật phẩm (`POST /store/items/:id/purchase`), phải thực hiện cập nhật điều kiện nguyên tử (`UPDATE users SET coin_balance = coin_balance - price WHERE id = ? AND coin_balance >= price` hoặc khóa dòng `SELECT ... FOR UPDATE`) để đảm bảo `coin_balance` **không bao giờ âm** kể cả khi có request đồng thời.
   - Ràng buộc duy nhất `(user_id, item_id)` trên `user_store_items` ngăn sở hữu trùng lặp cùng một vật phẩm; ràng buộc `(user_id, activity_date)` trên `daily_activity_logs` ngăn trùng dòng theo ngày.
4. **Quy ước thống kê từ vựng trên Dashboard (`GET /gamification/dashboard`):**
   - Phạm vi tập từ của người dùng bao gồm: toàn bộ từ thuộc các bộ từ cá nhân của user (`decks.user_id = currentUser.id AND decks.is_system = false`) **hợp với** các từ thuộc bộ từ hệ thống (`is_system = true`) mà user đã có bản ghi tiến độ trong `user_word_progress`.
   - Định nghĩa trạng thái nhất quán với `VOCAB` và `ROADMAPS`:
     - `masteredWords`: `mastery_status = 'MASTERED'` hoặc `is_manual_mastered = true`.
     - `learningWords`: `mastery_status = 'LEARNING'` và `is_manual_mastered = false`.
     - `unlearnedWords = totalWords - masteredWords - learningWords`.
     - `progressPct = totalWords === 0 ? 0 : Math.round((masteredWords / totalWords) * 100)`.
5. **Quy ước Heatmap 365 ngày:**
   - Mặc định trả về đúng 365 ngày liên tiếp tính đến `today` theo `APP_TIMEZONE`; nếu truyền `year` (`2020..2100`) thì trả về toàn bộ ngày từ `YYYY-01-01` đến `YYYY-12-31`.
   - Bảng phân mức cường độ `intensity` theo `wordsReviewed`: `0 -> 0`, `1..9 -> 1`, `10..24 -> 2`, `25..49 -> 3`, `>= 50 -> 4`.
6. **Quy ước Cửa hàng & Tải ảnh tùy chỉnh:**
   - Chỉ hiển thị và cho phép mua vật phẩm có `is_active = true`; người dùng vẫn được giữ và trang bị các vật phẩm mình đã mua trước đó kể cả khi Admin sau này ẩn (`is_active = false`).
   - Tại một thời điểm, mỗi người dùng chỉ trang bị tối đa 1 vật phẩm `is_equipped = true` cho mỗi loại `type` (`AVATAR`, `WALLPAPER`, `SPECIAL`).
   - Ảnh tùy chỉnh tải lên chỉ chấp nhận MIME `image/jpeg`, `image/png`, `image/webp` (không chấp nhận `.svg` để tránh XSS); giới hạn dung lượng **<= 2 MB** cho `AVATAR` (lưu `website/uploads/avatars/`) và **<= 5 MB** cho `WALLPAPER` (lưu `website/uploads/wallpapers/`); tên file sinh ngẫu nhiên an toàn (UUID + đuôi mở rộng chuẩn) để chống path traversal.
   - Đổi hoặc tải ảnh tùy chỉnh hoàn toàn miễn phí (`0 xu`), không áp dụng Paywall hay giới hạn số lần đổi.
7. **Phân trang, Bảo mật & Chuẩn API:**
   - Mọi endpoint `/api/v1/gamification/*` và `/api/v1/store/*` đều bắt buộc qua `JwtAuthGuard`, lấy `userId` duy nhất từ `@CurrentUser()`.
   - Phân trang lịch sử xu: `page >= 1` (mặc định `1`), `limit` trong `[1, 50]` (mặc định `20`).
   - Mọi response tuân thủ `{ success, data, meta? }` và lỗi chuẩn `{ success: false, error: { code, message } }`.

---

## 4. Ngoài phạm vi (Out of Scope)

- **Thương mại hóa & Thanh toán:** Nạp xu bằng tiền thật, cổng thanh toán VietQR/Stripe, gói VIP/PRO, mã giảm giá, quảng cáo xem để nhận xu hoặc chương trình Affiliate.
- **Quản trị danh mục vật phẩm Cửa hàng (CRUD):** Thêm, sửa, bật/tắt `is_active` hoặc xóa vật phẩm trong bảng `store_items`, cũng như thao tác cộng/trừ xu thủ công bởi quản trị viên (`ADMIN_ADJUST`) — thuộc module **ADMIN** (`POST /api/v1/admin/store/items`, `/admin`).
- **Tính năng xã hội / Bảng xếp hạng nhiều người dùng (Leaderboard):** Hệ thống phiên bản MVP tập trung cho **cá nhân tự học**; không xây dựng bảng xếp hạng công khai, kết bạn, tặng vật phẩm hay trao đổi xu giữa các tài khoản.
- **Chạy phiên luyện tập & Thuật toán SRS:** Logic 6 chế độ luyện tập, cập nhật `user_word_progress` và phát sự kiện `practice.completed` (thuộc **SRS_PRACTICE** & **PRACTICE_MODES** — module **GAMIFICATION** chỉ lắng nghe sự kiện và trả về kết quả thưởng).
- **Lắp ghép bố cục trang chủ `/home` & Thanh tiêu đề chung:** Ghép đồng thời widget Gamification, Lộ trình đã ghim, Ôn tập SRS nhanh và Đếm ngược kỳ thi lên `/home` và Header (thuộc **DASHBOARD** & **SETUP** — module **GAMIFICATION** chỉ cung cấp API, hooks và các widget độc lập).
- **Cơ chế "Đóng băng Streak" (Streak Freeze) trả phí hoặc chuỗi nhiệm vụ phức tạp (Quests/Achievements):** Không yêu cầu ở phiên bản cá nhân MVP để giữ hệ thống tinh gọn.

---

## 5. Giả định

1. **Mức thưởng mốc Streak cụ thể (7 / 14 / 30 ngày):** `PROJECT.md` nêu có cộng thêm thưởng mốc Streak `7/14/30 ngày` nhưng chưa ghi số xu cụ thể; chốt mức thưởng hợp lý và dễ kiểm thử: **7 ngày `+30 xu`**, **14 ngày `+70 xu`**, **30 ngày `+150 xu`** (dễ cấu hình tập trung qua hằng số `STREAK_MILESTONE_BONUSES` trong `GamificationService`).
2. **Bổ sung endpoint hỗ trợ hoàn thiện trải nghiệm Cửa hàng & Sổ cái:** Bên cạnh 5 endpoint cốt lõi trong `docs/04-api-design.md` (`GET /gamification/dashboard`, `GET /gamification/heatmap`, `GET /store/items`, `POST /store/items/:id/purchase`, `POST /store/items/:id/equip`), bổ sung 3 endpoint gọn nhẹ:
   - `GET /api/v1/gamification/transactions` (xem lịch sử biến động sổ cái `coin_transactions`).
   - `POST /api/v1/store/custom-media` (tải lên Avatar/Hình nền tùy chỉnh theo yêu cầu trang `/store` tại `docs/02-modules-breakdown.md` và `PROJECT.md`).
   - `DELETE /api/v1/store/wallpaper` (gỡ hình nền hiện tại về giao diện mặc định).
3. **Chuẩn hóa múi giờ tính Streak và Heatmap bằng `APP_TIMEZONE`:** Vì `daily_activity_logs.activity_date` và `users.last_study_date` là kiểu `DATE`, hệ thống chuẩn hóa ngày theo biến môi trường `APP_TIMEZONE` (mặc định `Asia/Ho_Chi_Minh`) để khớp đúng ngày địa phương của người học tại Việt Nam trên máy Windows cá nhân.
4. **Cơ chế xử lý `baseCoins` trong `PracticeCompletedEvent`:** Nếu sự kiện `practice.completed` truyền sẵn `baseCoins` là số nguyên dương hợp lệ, `GamificationService` có thể ưu tiên kiểm chứng theo bảng quy đổi chuẩn của `mode` (`FLASHCARD: 5`, `QUIZ: 10`, `TYPING: 10`, `MATCHING: 10`, `LISTENING: 15`, `MIXED_ARCADE: 20`) làm mặc định nhằm đảm bảo không bao giờ tính lệch xu giữa `SRS_PRACTICE` và `GAMIFICATION`.
5. **Tương thích cách tải ảnh đại diện giữa `AUTH` và `GAMIFICATION`:** Cả `POST /users/me/avatar` (module `AUTH`) và `POST /store/custom-media` với `type = AVATAR` (module `GAMIFICATION`) đều lưu vào `website/uploads/avatars/` với cùng ràng buộc `JPG/PNG/WEBP`, `<= 2 MB` và cập nhật `users.avatar_url`, bảo đảm trải nghiệm đồng nhất dù người dùng đổi ảnh ở `/settings` hay `/store`.
6. **Phạm vi đếm `totalWords` trên `GET /gamification/dashboard`:** Chỉ tính các từ trong bộ từ cá nhân của user kết hợp với các từ hệ thống mà user đã phát sinh tiến độ trong `user_word_progress`, tránh việc hàng nghìn từ mẫu của lộ trình hệ thống chưa từng học làm kéo tỷ lệ `progressPct` trên trang chủ xuống gần `0%`, đồng thời luôn đảm bảo bất biến `0 <= masteredWords + learningWords <= totalWords`.
7. **Dữ liệu vật phẩm Cửa hàng mẫu từ `SETUP`:** Script `pnpm db:seed` ở module `SETUP` nạp sẵn một tập vật phẩm mẫu (`AVATAR`, `WALLPAPER`, `SPECIAL` với `is_active = true` và nhiều mức giá xu khác nhau) để trang `/store` và kiểm thử đổi/trang bị vật phẩm hoạt động ngay mà chưa cần dùng trang `/admin`.

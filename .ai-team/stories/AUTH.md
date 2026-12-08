# User Stories — Module AUTH (Xác thực & Hồ sơ cá nhân)

## 1. Tóm tắt phạm vi module

Module **AUTH** chịu trách nhiệm bảo vệ dữ liệu học tập cá nhân, quản lý phiên đăng nhập và lưu trữ toàn bộ cấu hình cá nhân hóa của người học trong **Personal Vocabulary App**:

- **Xác thực & Phiên làm việc (`/auth/*`, `/login`):** Đăng ký và đăng nhập bằng **Email + Password** (ưu tiên chạy mượt trên máy cá nhân không cần dịch vụ ngoài), làm mới phiên tự động bằng **JWT Access Token** (`Bearer`) + **Refresh Token** (`HttpOnly Cookie`), đăng xuất an toàn, và hỗ trợ tùy chọn **Email OTP 6 số** cùng **Google OAuth** qua biến môi trường `.env`.
- **Hồ sơ & Cài đặt cá nhân (`/users/me`, `/settings`):** Xem và cập nhật tên hiển thị (xử lý chuẩn, không lỗi `undefined`), ảnh đại diện, đổi mật khẩu, thiết lập **ngày thi mục tiêu** (đếm ngược kỳ thi), **khung giờ nhắc học hàng ngày**, cấu hình **phát âm TTS mặc định** (giọng đọc & tốc độ) và **giao diện Sáng / Tối** (`light` / `dark`).
- **Đồng bộ trạng thái Frontend:** Cung cấp các Zustand store (`auth.store.ts`, `theme.store.ts`, `audio.store.ts`), hook/API client (`features/auth/`) và kiểu dữ liệu dùng chung (`packages/shared/src/modules/auth.types.ts`) để các module khác sử dụng thống nhất.

---

## 2. Danh sách User Stories & Acceptance Criteria

### AUTH-01: Đăng ký tài khoản bằng Email & Mật khẩu
**User Story:** Là người học mới, tôi muốn đăng ký tài khoản bằng email, mật khẩu và tên hiển thị, để bắt đầu sử dụng hệ thống ngay trên máy cá nhân mà không cần dịch vụ bên ngoài.

**Acceptance Criteria:**
- **AC1 (Đăng ký thành công):**
  - **Given** người dùng chưa đăng nhập và đang ở trang `/login` (tab Đăng ký).
  - **When** người dùng nhập email hợp lệ chưa tồn tại, mật khẩu đủ điều kiện (≥ 8 ký tự), tên hiển thị hợp lệ và gửi yêu cầu `POST /api/v1/auth/register`.
  - **Then** hệ thống tạo bản ghi trong `users` với `password_hash` mã hóa bằng `bcryptjs`, `role = USER`, các giá trị mặc định (`tts_voice = Aria`, `tts_speed = 1.0`, `theme = light`), trả về `201` kèm `accessToken` + thông tin user (không có `password_hash`), thiết lập Refresh Token trong `HttpOnly Cookie` và điều hướng sang `/home`.
- **AC2 (Email đã tồn tại):**
  - **Given** email đã được đăng ký trước đó trong bảng `users`.
  - **When** người dùng gửi yêu cầu đăng ký với cùng email (không phân biệt hoa/thường).
  - **Then** API trả về `409 Conflict` với thông báo lỗi rõ ràng và không tạo bản ghi trùng lặp.
- **AC3 (Dữ liệu đầu vào không hợp lệ):**
  - **Given** người dùng nhập sai định dạng email, mật khẩu ngắn hơn 8 ký tự, hoặc tên hiển thị rỗng/chỉ chứa khoảng trắng.
  - **When** người dùng bấm nút Đăng ký hoặc gửi thẳng lên API.
  - **Then** form hiển thị lỗi validate ngay tại trường tương ứng (Zod) và API trả về `400 Bad Request` nếu bỏ qua validate client.

---

### AUTH-02: Đăng nhập bằng Email & Mật khẩu
**User Story:** Là người học cá nhân (hoặc quản trị viên cá nhân), tôi muốn đăng nhập bằng email và mật khẩu đã đăng ký, để truy cập kho từ vựng, lộ trình và tiến độ học tập của riêng mình.

**Acceptance Criteria:**
- **AC1 (Đăng nhập thành công):**
  - **Given** tài khoản đã tồn tại trong `users` (bao gồm tài khoản `ADMIN` mặc định từ dữ liệu seed).
  - **When** người dùng nhập đúng email và mật khẩu tại `/login` (`POST /api/v1/auth/login`).
  - **Then** API xác thực thành công qua `bcryptjs`, lưu hash của Refresh Token vào bảng `refresh_tokens`, trả về `200` với `accessToken` + thông tin `user` (gồm `role`), thiết lập `HttpOnly Cookie` chứa Refresh Token, lưu phiên vào `auth.store.ts` và điều hướng vào `/home`.
- **AC2 (Sai thông tin đăng nhập):**
  - **Given** người dùng nhập sai mật khẩu hoặc email chưa tồn tại.
  - **When** gửi yêu cầu `POST /api/v1/auth/login`.
  - **Then** API trả về `401 Unauthorized` với thông báo chung ("Email hoặc mật khẩu không chính xác"), không tiết lộ email có tồn tại hay không.
- **AC3 (Tài khoản chỉ tạo qua OAuth/OTP chưa có mật khẩu):**
  - **Given** tài khoản trong `users` có `password_hash = null`.
  - **When** người dùng thử đăng nhập bằng Email + Mật khẩu.
  - **Then** API trả về `401 Unauthorized` với hướng dẫn đăng nhập bằng phương thức tương ứng (OTP/Google) thay vì lỗi `500`.

---

### AUTH-03: Duy trì phiên (Refresh Token), Bảo vệ route & Đăng xuất
**User Story:** Là người học cá nhân, tôi muốn phiên đăng nhập tự động gia hạn khi Access Token hết hạn và có thể đăng xuất dứt điểm khi cần, để không bị gián đoạn lúc luyện tập mà vẫn đảm bảo an toàn tài khoản.

**Acceptance Criteria:**
- **AC1 (Tự động làm mới Access Token):**
  - **Given** Access Token của người dùng đã hết hạn nhưng trình duyệt vẫn có Refresh Token hợp lệ và chưa bị thu hồi trong `HttpOnly Cookie`.
  - **When** Frontend gọi `POST /api/v1/auth/refresh` (hoặc interceptor tự gọi khi gặp `401`).
  - **Then** API kiểm tra hash token trong `refresh_tokens` còn hạn và chưa revoke, xoay vòng (rotate) Refresh Token mới, cấp `accessToken` mới (`200`) và yêu cầu gốc được thực thi lại mượt mà.
- **AC2 (Refresh Token hết hạn hoặc bị thu hồi):**
  - **Given** Cookie Refresh Token không tồn tại, hết hạn hoặc đã bị thu hồi trong `refresh_tokens`.
  - **When** gọi `POST /api/v1/auth/refresh`.
  - **Then** API trả về `401 Unauthorized`, xóa cookie, Frontend xóa trạng thái trong `auth.store.ts` và chuyển người dùng về `/login`.
- **AC3 (Đăng xuất chủ động):**
  - **Given** người dùng đang đăng nhập trong khu vực `(dashboard)`.
  - **When** người dùng bấm "Đăng xuất" (`POST /api/v1/auth/logout`).
  - **Then** Backend đánh dấu thu hồi/xóa Refresh Token hiện tại trong `refresh_tokens`, xóa `HttpOnly Cookie`; Frontend xóa `auth.store.ts` + cache React Query và chuyển về `/login`.
- **AC4 (Bảo vệ tuyến đường):**
  - **Given** người dùng chưa đăng nhập cố truy cập `/home` hoặc `/settings`.
  - **When** trang được tải.
  - **Then** ứng dụng tự động điều hướng về `/login`; ngược lại, người dùng đã đăng nhập truy cập `/login` sẽ được chuyển về `/home`.

---

### AUTH-04: Đăng nhập bằng Email OTP 6 số (Tùy chọn)
**User Story:** Là người học cá nhân, tôi muốn đăng nhập nhanh bằng mã OTP 6 số gửi qua email, để không cần ghi nhớ mật khẩu khi sử dụng.

**Acceptance Criteria:**
- **AC1 (Yêu cầu gửi mã OTP):**
  - **Given** người dùng chọn tab/phương thức "Email OTP" tại `/login` và nhập địa chỉ email hợp lệ.
  - **When** gửi `POST /api/v1/auth/otp/request`.
  - **Then** hệ thống sinh mã OTP 6 chữ số, lưu bản hash kèm thời điểm hết hạn (5 phút) vào bảng `otp_codes`, vô hiệu hóa các OTP chưa dùng trước đó của email này, gửi email qua SMTP (nếu đã cấu hình) hoặc ghi mã OTP ra server console (khi chạy local chưa có SMTP) và trả về `200` (không trả mã OTP trong response body ở môi trường production).
- **AC2 (Xác thực OTP thành công):**
  - **Given** người dùng có mã OTP 6 số hợp lệ và còn hạn.
  - **When** gửi `POST /api/v1/auth/otp/verify` với `email` và `code`.
  - **Then** hệ thống đánh dấu OTP đã sử dụng, tìm tài khoản theo email (hoặc tự tạo tài khoản `USER` mới với `display_name` chuẩn hóa từ email nếu chưa tồn tại), cấp `accessToken` + `HttpOnly` Refresh Token Cookie và đăng nhập thành công vào `/home`.
- **AC3 (OTP sai, hết hạn hoặc quá số lần thử):**
  - **Given** người dùng nhập mã OTP sai, mã đã hết hạn (> 5 phút), đã sử dụng, hoặc đã nhập sai quá 5 lần.
  - **When** gửi `POST /api/v1/auth/otp/verify`.
  - **Then** API trả về `400` hoặc `401` kèm lý do rõ ràng và không cấp token.

---

### AUTH-05: Đăng nhập bằng Google OAuth (Tùy chọn)
**User Story:** Là người học cá nhân, tôi muốn đăng nhập bằng tài khoản Google khi đã cấu hình OAuth, để truy cập ứng dụng chỉ với một lần bấm.

**Acceptance Criteria:**
- **AC1 (Đăng nhập Google thành công khi đã cấu hình):**
  - **Given** hệ thống đã cấu hình hợp lệ `GOOGLE_CLIENT_ID` trong `.env` và người dùng gửi Google ID Token hợp lệ tới `POST /api/v1/auth/oauth/google`.
  - **When** Backend xác minh chữ ký và `audience` của ID Token với Google.
  - **Then** hệ thống liên kết với tài khoản trùng email đã có hoặc tạo mới tài khoản `USER` (lấy `display_name` và `avatar_url` từ hồ sơ Google nếu chưa có), cấp `accessToken` + `HttpOnly` Refresh Token Cookie và điều hướng vào `/home`.
- **AC2 (Chưa cấu hình Google OAuth):**
  - **Given** biến môi trường `GOOGLE_CLIENT_ID` bị bỏ trống.
  - **When** người dùng mở trang `/login` hoặc gọi trực tiếp `POST /api/v1/auth/oauth/google`.
  - **Then** giao diện ẩn hoặc vô hiệu hóa nút Google kèm chú thích chưa bật cấu hình, và API trả về `503 Service Unavailable` (hoặc `400`) với mã lỗi rõ ràng, không gây crash ứng dụng.
- **AC3 (Token Google không hợp lệ):**
  - **Given** client gửi ID Token giả mạo, hết hạn hoặc sai `audience`.
  - **When** gọi `POST /api/v1/auth/oauth/google`.
  - **Then** API từ chối với `401 Unauthorized` và không tạo/đăng nhập tài khoản.

---

### AUTH-06: Xem hồ sơ cá nhân & Đồng bộ trạng thái người dùng
**User Story:** Là người học đã đăng nhập, tôi muốn hệ thống tải đầy đủ hồ sơ và các cài đặt cá nhân của mình, để mọi thành phần giao diện (Header, Sidebar, Settings, TTS, Theme) hiển thị chính xác và đồng nhất.

**Acceptance Criteria:**
- **AC1 (Lấy đầy đủ thông tin hồ sơ):**
  - **Given** người dùng có `accessToken` hợp lệ.
  - **When** gọi `GET /api/v1/users/me`.
  - **Then** API trả về `200` theo chuẩn `{ success: true, data: { ... } }` bao gồm `id`, `email`, `displayName`, `avatarUrl`, `activeWallpaperUrl`, `role`, `coinBalance`, `currentStreak`, `longestStreak`, `lastStudyDate`, `examName`, `examTargetDate`, `reminderTime`, `ttsVoice`, `ttsSpeed`, `theme` và tuyệt đối không chứa `passwordHash`.
- **AC2 (Chuẩn hóa tên hiển thị, không lỗi `undefined`):**
  - **Given** hồ sơ người dùng được tải lên Header, Sidebar và trang `/settings`.
  - **When** trường `displayName` trong dữ liệu cũ bị trống hoặc `null`.
  - **Then** hệ thống tự động fallback sang phần tiền tố email hoặc `"Người học"`, đảm bảo giao diện không bao giờ hiển thị chữ `"undefined"` hoặc `"null"`.
- **AC3 (Đồng bộ store sau khi tải `/users/me`):**
  - **Given** `GET /api/v1/users/me` trả về thành công khi mở ứng dụng.
  - **When** dữ liệu được nạp vào Frontend.
  - **Then** `auth.store.ts`, `audio.store.ts` (`ttsVoice`, `ttsSpeed`) và `theme.store.ts` (`theme`) đều được đồng bộ khớp với dữ liệu từ máy chủ.

---

### AUTH-07: Cập nhật hồ sơ cá nhân (Tên hiển thị & Ảnh đại diện)
**User Story:** Là người học cá nhân, tôi muốn chỉnh sửa tên hiển thị và ảnh đại diện của mình trong trang Cài đặt, để cá nhân hóa không gian học tập.

**Acceptance Criteria:**
- **AC1 (Cập nhật tên hiển thị):**
  - **Given** người dùng đang ở trang `/settings`.
  - **When** người dùng sửa tên hiển thị (2–60 ký tự sau khi trim khoảng trắng) và bấm Lưu (`PATCH /api/v1/users/me`).
  - **Then** API cập nhật `users.display_name`, trả về hồ sơ mới (`200`), hiển thị thông báo lưu thành công và cập nhật ngay tên trên Header/Sidebar mà không cần tải lại trang.
- **AC2 (Cập nhật ảnh đại diện cá nhân):**
  - **Given** người dùng chọn tải lên ảnh đại diện (`JPG`, `PNG`, `WEBP`, dung lượng ≤ 2 MB) tại trang `/settings`.
  - **When** người dùng xác nhận tải lên.
  - **Then** Backend lưu tệp vào `website/uploads/avatars/` với tên tệp an toàn (tránh path traversal), cập nhật `users.avatar_url` (đường dẫn `/uploads/avatars/...`) và hiển thị ngay ảnh mới trên toàn giao diện.
- **AC3 (Từ chối dữ liệu/tệp không hợp lệ):**
  - **Given** người dùng nhập tên rỗng/quá 60 ký tự hoặc tải lên tệp sai định dạng (VD: `.exe`, `.svg`) hoặc vượt quá 2 MB.
  - **When** gửi yêu cầu cập nhật.
  - **Then** hệ thống báo lỗi validate rõ ràng (`400 Bad Request`) và giữ nguyên dữ liệu cũ.

---

### AUTH-08: Cài đặt ngày thi mục tiêu & Đếm ngược kỳ thi
**User Story:** Là người học đang ôn thi, tôi muốn cài đặt tên kỳ thi và ngày thi mục tiêu, để luôn nhìn thấy số ngày còn lại trên thanh tiêu đề và chủ động kế hoạch ôn tập.

**Acceptance Criteria:**
- **AC1 (Thiết lập ngày thi trong tương lai):**
  - **Given** người dùng đang ở mục "Mục tiêu kỳ thi" tại `/settings`.
  - **When** người dùng nhập `examName` (VD: `"IELTS 7.5"`) và `examTargetDate` (định dạng `YYYY-MM-DD`) rồi bấm Lưu (`PATCH /api/v1/users/me`).
  - **Then** dữ liệu được lưu vào `users.exam_name` và `users.exam_target_date`; bộ đếm ngược tính chính xác số ngày còn lại (`Còn N ngày` khi `targetDate > hôm nay`) và cập nhật ngay trên giao diện.
- **AC2 (Hiển thị các mốc ngày đặc biệt):**
  - **Given** người dùng đã lưu `examTargetDate`.
  - **When** `examTargetDate` trùng ngày hiện tại hoặc đã qua ngày hiện tại.
  - **Then** hệ thống hiển thị trạng thái tương ứng ("Hôm nay là ngày thi!" hoặc "Đã qua N ngày" kèm gợi ý cập nhật mục tiêu mới), không hiển thị số âm khó hiểu.
- **AC3 (Xóa mục tiêu ngày thi):**
  - **Given** người dùng đã thiết lập ngày thi trước đó.
  - **When** người dùng xóa trống ngày thi và lưu (`examTargetDate: null`, `examName: null`).
  - **Then** API cập nhật về `null` và bộ đếm ngược trên thanh tiêu đề chuyển về trạng thái chưa đặt mục tiêu (gợi ý đặt ngày thi).

---

### AUTH-09: Cài đặt khung giờ nhắc nhở học từ hàng ngày
**User Story:** Là người học cá nhân, tôi muốn thiết lập khung giờ nhắc học hàng ngày (hoặc tắt nhắc nhở), để duy trì thói quen ôn từ đều đặn và giữ chuỗi Streak.

**Acceptance Criteria:**
- **AC1 (Bật và lưu khung giờ nhắc học):**
  - **Given** người dùng ở mục "Nhắc nhở học tập" tại `/settings`.
  - **When** người dùng bật nhắc nhở, chọn giờ hợp lệ định dạng `HH:mm` (VD: `20:30`) và bấm Lưu (`PATCH /api/v1/users/me`).
  - **Then** API lưu `reminder_time = "20:30"` vào bảng `users`, trả về `200` và giữ nguyên cấu hình khi tải lại trang.
- **AC2 (Tắt nhắc nhở):**
  - **Given** người dùng đang bật nhắc học.
  - **When** người dùng tắt công tắc nhắc nhở và lưu (`reminderTime: null`).
  - **Then** API cập nhật `users.reminder_time = null` và ứng dụng không phát thông báo nhắc học nữa.
- **AC3 (Hiển thị nhắc học khi đến giờ):**
  - **Given** người dùng đang mở ứng dụng web, đã bật `reminderTime`, và hôm nay chưa hoàn thành phiên học nào (`lastStudyDate < hôm nay`).
  - **When** đồng hồ trình duyệt chạm hoặc vượt qua `reminderTime` trong ngày (mỗi ngày tối đa 1 lần).
  - **Then** ứng dụng hiển thị thông báo nhắc ôn từ (toast/banner trong app, và Web Notification nếu người dùng đã cấp quyền trình duyệt) kèm nút đi nhanh tới ôn tập.
- **AC4 (Từ chối định dạng giờ sai):**
  - **Given** client gửi giá trị `reminderTime` không đúng `HH:mm` (VD: `"25:99"` hoặc `"abc"`).
  - **When** gọi `PATCH /api/v1/users/me`.
  - **Then** API trả về `400 Bad Request`.

---

### AUTH-10: Cài đặt giọng đọc & tốc độ phát âm TTS mặc định
**User Story:** Là người học tiếng Anh, tôi muốn chọn giọng đọc TTS mặc định và tốc độ phát âm phù hợp kèm nghe thử trực tiếp, để luyện nghe và phát âm nhất quán trên toàn ứng dụng.

**Acceptance Criteria:**
- **AC1 (Lưu giọng đọc và tốc độ TTS):**
  - **Given** người dùng ở mục "Cài đặt phát âm (TTS)" tại `/settings`.
  - **When** người dùng chọn một trong 4 giọng chuẩn (`Aria`, `Andrew`, `Sonia`, `Ryan`), chọn tốc độ trong khoảng `0.75x – 2.0x` (VD: `1.25`) và bấm Lưu (`PATCH /api/v1/users/me`).
  - **Then** API lưu `tts_voice` và `tts_speed` vào `users`, trả về `200`, đồng thời cập nhật `audio.store.ts` để các màn hình từ vựng và luyện tập áp dụng ngay.
- **AC2 (Nghe thử giọng đọc trực tiếp):**
  - **Given** người dùng chọn giọng đọc và tốc độ mong muốn tại `/settings`.
  - **When** người dùng bấm nút "Nghe thử" với câu mẫu tiếng Anh.
  - **Then** trình phát `tts-player` phát âm theo đúng giọng và tốc độ đang chọn (và tự động fallback sang Web Speech API nếu máy ngoại tuyến/dịch vụ Edge TTS lỗi mạng).
- **AC3 (Validate giá trị TTS ngoài phạm vi):**
  - **Given** client gửi `ttsVoice` không nằm trong `{Aria, Andrew, Sonia, Ryan}` hoặc `ttsSpeed < 0.75` hoặc `ttsSpeed > 2.0`.
  - **When** gọi `PATCH /api/v1/users/me`.
  - **Then** API trả về `400 Bad Request` và không thay đổi cấu hình hiện tại.

---

### AUTH-11: Chuyển đổi & đồng bộ giao diện Sáng / Tối (Light / Dark Mode)
**User Story:** Là người học thường ôn từ cả ban ngày lẫn buổi tối, tôi muốn chuyển đổi nhanh giữa giao diện Sáng và Tối theo phong cách vở ghi chép, để bảo vệ mắt và giữ nguyên lựa chọn giữa các lần truy cập.

**Acceptance Criteria:**
- **AC1 (Chuyển đổi tức thì không giật màn hình):**
  - **Given** người dùng đang sử dụng ứng dụng ở chế độ `light`.
  - **When** người dùng chuyển sang `dark` tại nút chuyển nhanh trên giao diện hoặc trong `/settings`.
  - **Then** `theme.store.ts` cập nhật ngay class theme trên thẻ gốc (`html`), lưu vào `localStorage` để lần mở lại không bị nháy sáng, đồng thời gọi `PATCH /api/v1/users/me` lưu `theme = "dark"` vào DB.
- **AC2 (Đồng bộ giữa các phiên đăng nhập):**
  - **Given** tài khoản đã lưu `theme = "dark"` trong DB.
  - **When** người dùng đăng nhập từ trình duyệt mới hoặc sau khi xóa `localStorage`.
  - **Then** ứng dụng tự động áp dụng giao diện `dark` ngay sau khi tải `GET /api/v1/users/me`.
- **AC3 (Validate giá trị theme):**
  - **Given** client gửi `theme` khác `"light"` và `"dark"`.
  - **When** gọi `PATCH /api/v1/users/me`.
  - **Then** API trả về `400 Bad Request`.

---

### AUTH-12: Đổi mật khẩu tài khoản
**User Story:** Là người học sử dụng tài khoản Email & Mật khẩu (đặc biệt khi triển khai lên VPS riêng), tôi muốn đổi mật khẩu hiện tại sang mật khẩu mới, để tăng cường bảo mật cho dữ liệu học tập cá nhân.

**Acceptance Criteria:**
- **AC1 (Đổi mật khẩu thành công):**
  - **Given** người dùng đã đăng nhập bằng tài khoản có `password_hash` và đang ở mục Bảo mật tại `/settings`.
  - **When** người dùng nhập đúng mật khẩu hiện tại, nhập mật khẩu mới hợp lệ (≥ 8 ký tự, khác mật khẩu cũ) và xác nhận mật khẩu mới khớp nhau (`PATCH /api/v1/users/me/password`).
  - **Then** Backend cập nhật `password_hash` mới bằng `bcryptjs`, thu hồi các Refresh Token ở phiên/thiết bị khác (giữ hoặc làm mới phiên hiện tại) và trả về `200`.
- **AC2 (Sai mật khẩu hiện tại hoặc mật khẩu mới không hợp lệ):**
  - **Given** người dùng nhập sai mật khẩu hiện tại, mật khẩu mới < 8 ký tự, hoặc mật khẩu mới trùng mật khẩu cũ.
  - **When** gửi `PATCH /api/v1/users/me/password`.
  - **Then** API trả về `400 Bad Request` (hoặc `401` khi sai mật khẩu hiện tại) với thông báo cụ thể và không thay đổi mật khẩu.

---

## 3. Business Rules & Giới hạn

1. **Chuẩn hóa phản hồi & Bảo mật dữ liệu:**
   - Mọi endpoint thuộc `/api/v1/auth/*` và `/api/v1/users/*` tuân theo chuẩn response `{ success, data, meta? }` và `ValidationPipe` toàn cục của NestJS.
   - Tuyệt đối không trả `password_hash`, refresh token thô hoặc mã OTP thô trong response API.
   - Người dùng chỉ được đọc/sửa hồ sơ của chính mình dựa trên `userId` giải mã từ JWT (`@CurrentUser()`), không nhận `userId` từ body/params.
   - `role` mặc định khi tự đăng ký là `USER`; API công khai (`/auth/register`, `/users/me`) bỏ qua hoặc từ chối mọi trường `role`, `coinBalance`, `currentStreak` do client tự truyền lên.
2. **Mật khẩu & Token:**
   - Mật khẩu tối thiểu **8 ký tự**, tối đa **128 ký tự**, mã hóa bằng `bcryptjs` (tối thiểu 10 salt rounds).
   - Email được chuẩn hóa (`trim()` + `toLowerCase()`) trước khi lưu và truy vấn.
   - `Access Token` (JWT) có thời hạn mặc định **15 phút**; `Refresh Token` có thời hạn mặc định **7 ngày** (cấu hình qua `.env`), lưu dạng **hash** trong bảng `refresh_tokens`, truyền qua Cookie `HttpOnly`, `SameSite=Lax`, `Secure` (bật khi `NODE_ENV=production` với HTTPS).
   - Khi `POST /auth/refresh` chạy thành công, thực hiện rotation: thu hồi Refresh Token cũ và cấp cặp Access/Refresh mới.
3. **OTP & OAuth:**
   - Mã OTP gồm **6 chữ số**, lưu dạng hash trong `otp_codes`, hết hạn sau **5 phút**, chỉ dùng **1 lần**, giới hạn tối đa **5 lần nhập sai** cho mỗi mã và **cooldown 60 giây** giữa 2 lần yêu cầu cho cùng 1 email.
   - Khi chưa cấu hình biến SMTP trong `.env`, hệ thống vẫn cho phép chạy luồng OTP ở local bằng cách ghi log mã OTP ra console backend.
   - Google OAuth chỉ kích hoạt khi có `GOOGLE_CLIENT_ID` trong `.env`.
4. **Ràng buộc hồ sơ & Cài đặt cá nhân:**
   - `display_name`: độ dài **2–60 ký tự** sau khi trim; không bao giờ để giao diện hiển thị `undefined`/`null`.
   - Ảnh đại diện tải lên: chỉ chấp nhận `image/jpeg`, `image/png`, `image/webp`; dung lượng tối đa **2 MB**; lưu tại `website/uploads/avatars/`.
   - `exam_name`: tối đa **100 ký tự** (cho phép `null`). `exam_target_date`: định dạng ISO `YYYY-MM-DD` (cho phép `null`).
   - `reminder_time`: định dạng 24 giờ `HH:mm` từ `00:00` đến `23:59` (cho phép `null` khi tắt).
   - `tts_voice`: chỉ thuộc tập cố định `['Aria', 'Andrew', 'Sonia', 'Ryan']` (mặc định `'Aria'`).
   - `tts_speed`: số thực trong đoạn **`[0.75, 2.0]`** (mặc định `1.0`, bước gợi ý trên UI là `0.25`).
   - `theme`: chỉ thuộc tập `['light', 'dark']` (mặc định `'light'`).
5. **Không thương mại hóa:** Không giới hạn số giọng đọc TTS, không khóa Dark Mode, không kiểm tra gói VIP/PRO hay hạn mức thiết bị.

---

## 4. Ngoài phạm vi (Out of Scope)

- Hệ thống gói cước VIP/PRO, Paywall, cổng thanh toán VietQR, Affiliate hoặc quản lý hạn mức theo hạng tài khoản.
- Quản trị nhiều người dùng (CRUD danh sách user, phân quyền/khóa tài khoản khác) — hệ thống chỉ phục vụ cá nhân (1 chủ sở hữu `ADMIN` và các tài khoản tự đăng ký nếu chia sẻ bạn bè).
- Xác thực hai lớp (2FA/TOTP), Passkey/WebAuthn, đăng nhập bằng Facebook/Apple/GitHub.
- Luồng "Quên mật khẩu qua liên kết đặt lại trong email" phức tạp (người dùng có thể đăng nhập bằng Email OTP nếu bật hoặc đổi trực tiếp trên máy cá nhân).
- Mua vật phẩm bằng xu và trang bị Avatar/Hình nền từ Cửa hàng (`/store/*`, thuộc module **GAMIFICATION** — module **AUTH** chỉ lưu/hiển thị `avatar_url`, `active_wallpaper_url` và cho phép tải ảnh đại diện trong hồ sơ).
- Dịch vụ tạo và cache file MP3 bằng `msedge-tts` ở Backend (thuộc module **VOCAB** & **SETUP** `tts-player.ts` — **AUTH** chỉ lưu cấu hình giọng/tốc độ, quản lý `audio.store.ts` và gọi `tts-player` để nghe thử).
- Gửi Push Notification khi đóng trình duyệt (Service Worker / FCM) hoặc gửi email nhắc học tự động theo lịch nền qua SMTP cron.
- Bố cục tổng hợp trang chủ `/home` và thanh tiêu đề tích hợp đầy đủ widget Streak/Xu/Roadmap (thuộc **SETUP** & **DASHBOARD**).

---

## 5. Giả định

1. **Ưu tiên Email + Password làm phương thức mặc định cho máy cá nhân Windows:** Không yêu cầu người dùng cấu hình SMTP hay Google Cloud OAuth mới có thể đăng nhập và sử dụng toàn bộ hệ thống.
2. **Tài khoản `ADMIN` mặc định được khởi tạo bởi module `SETUP`:** Script `pnpm db:seed` tạo sẵn 1 tài khoản cá nhân có `role = ADMIN` (thông tin đăng nhập demo lấy từ `.env.example`, không hardcode mật khẩu thật trong mã nguồn); các tài khoản đăng ký mới qua `/auth/register` hoặc OTP/OAuth có `role = USER`.
3. **Bổ sung endpoint chuẩn hóa phiên và bảo mật:** Bên cạnh các endpoint liệt kê trong `docs/04-api-design.md` (`/auth/login`, `/auth/otp/request`, `/auth/otp/verify`, `/auth/oauth/google`, `/users/me`), module **AUTH** cung cấp thêm `POST /auth/register`, `POST /auth/refresh`, `POST /auth/logout`, `PATCH /users/me/password` và `POST /users/me/avatar` để hoàn thiện trọn vẹn vòng đời xác thực JWT + Refresh Cookie và cập nhật ảnh đại diện cá nhân.
4. **Ánh xạ tên giọng TTS thân thiện sang giọng Edge Neural:** Các giá trị lưu trong DB là tên ngắn (`Aria`, `Andrew`, `Sonia`, `Ryan`) và được ánh xạ tương ứng sang `en-US-AriaNeural`, `en-US-AndrewNeural`, `en-GB-SoniaNeural`, `en-GB-RyanNeural` ở lớp TTS.
5. **Nhắc nhở học từ hoạt động phía trình duyệt (Client-side):** Dựa trên `reminder_time` và `last_study_date` từ `/users/me`, Frontend kiểm tra định kỳ khi người dùng đang mở tab ứng dụng và hiển thị thông báo trong app (kèm Web Notification API nếu người dùng đồng ý cấp quyền), không cần chạy hạ tầng Push Server riêng.
6. **Cài đặt `theme` và `tts` sẵn dùng ngay cả trước khi API kịp phản hồi:** Frontend cache `theme` và cài đặt TTS vào `localStorage` thông qua Zustand persist, sau đó đồng bộ lại với máy chủ khi `GET /users/me` hoàn tất.

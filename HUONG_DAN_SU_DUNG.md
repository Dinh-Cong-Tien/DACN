# Hướng dẫn sử dụng OrbiLingo

> Nền tảng luyện thi TOEIC, VSTEP và Tiếng Anh THPT. Cập nhật 26/12/2026.
>
> - Web: https://toeic-frontend-8ewz.onrender.com
> - API: https://toeic-backend-sg.onrender.com (máy chủ miễn phí: lần đầu mở sau thời gian nghỉ có thể chờ 30–60 giây)

## 0. Tài khoản dùng thử

| Vai trò | Email | Mật khẩu | Trang bắt đầu |
|---|---|---|---|
| Học viên | student@orbi.edu.vn | Orbi@2026 | `/` → `/app/learning-path` |
| Giáo viên | teacher@orbi.edu.vn | Orbi@2026 | `/teacher/dashboard` |
| Trưởng bộ môn | head@orbi.edu.vn | Orbi@2026 | `/head/dashboard` |
| Quản trị viên | admin@orbi.edu.vn | Orbi@2026 | `/admin/dashboard` |

Đăng nhập tại **/auth/login**. Hệ thống tự chuyển tới đúng khu vực theo vai trò.

---

## 1. Khách (chưa đăng nhập)

| Trang | Đường dẫn | Dùng để |
|---|---|---|
| Trang chủ | `/` | Giới thiệu, cách học 5 bước |
| TOEIC / VSTEP | `/toeic`, `/vstep` | Cấu trúc đề, hướng dẫn kỹ năng từng Part (`/toeic?bai=...`) |
| Khoá học | `/courses?muc=toeic\|vstep\|thpt` | Xem chương, bài của từng khoá |
| Đề thi thử | `/mock-tests` | Danh sách đề các năm (ETS, Pass TOEIC, đề VSTEP) |
| Làm thử | `/try` | Vài câu kiểm tra nhanh, không cần tài khoản |
| Ngân hàng câu hỏi | `/question-bank` | Xem câu hỏi mẫu theo Part |
| Quy đổi điểm | `/score-converter` | TOEIC ↔ VSTEP ↔ CEFR ↔ IELTS |
| Kho tài liệu mở | `/resources` | Tài liệu, kênh học miễn phí |
| Kinh nghiệm thi | `/blog` | Bài viết theo chuyên mục |
| Bảng giá | `/pricing` | Các gói VIP |
| FAQ, Liên hệ, Trợ giúp | `/faq`, `/contact`, `/help` | Thông tin hỗ trợ |

---

## 2. Tài khoản

1. **Đăng ký** (`/auth/register`): nhập họ tên, email, mật khẩu, sau đó xác thực email.
2. **Khởi tạo** (`/onboarding`), làm lần lượt:
   1. Chọn kỳ thi (TOEIC / VSTEP).
   2. Chọn điểm mục tiêu và ngày thi.
   3. Đặt số phút học mỗi ngày.
   4. Tự đánh giá kỹ năng.
   5. Làm **bài kiểm tra đầu vào** (có thể bỏ qua).

   Xong các bước này, hệ thống sinh **lộ trình cá nhân**.
3. **Quên mật khẩu** (`/auth/forgot-password`): gửi yêu cầu, sau đó admin cấp mật khẩu tạm.
4. **Cài đặt** (`/app/settings`):
   - đổi thông tin, ảnh đại diện, mật khẩu;
   - bật xác thực 2 lớp (TOTP);
   - đổi giao diện Sáng / Tối;
   - bật / tắt nhắc học.
5. **Thông báo**: bấm chuông góc phải. Gồm bài tập mới, điểm, phúc khảo, gói VIP.

---

## 3. Học viên

### 3.1 Lộ trình học (`/app/learning-path`) — nên bắt đầu ở đây

Lộ trình đi theo nguyên tắc **học trước, luyện sau**, gồm 3 chặng:

| Chặng | Nội dung |
|---|---|
| 1. Nền tảng | Bài của lớp (nếu có) → đọc hướng dẫn kỹ năng yếu nhất → ngữ pháp nền → flashcard → luyện Part yếu nhất (10 câu) |
| 2. Chuyên sâu | Mỗi Part: học ngữ pháp liên quan **ngay trước** khi luyện Part đó (15 câu); ôn lỗi sai, flashcard |
| 3. Thực chiến | Làm 3 đề thật các năm, xen giữa là bước "Xem lại lỗi sai của đề vừa làm" |

- Mỗi mục chỉ mở khi mục trước đã xong (trạng thái Khoá → Đang học → Xong).
- Mục ngữ pháp tính là xong khi làm đủ 10 câu.
- Mục **Bài đọc** (hướng dẫn kỹ năng): đọc xong bấm **"Đã học xong"**.
- Thanh **Hôm nay học gì** ở trang chủ gợi ý đúng mục kế tiếp của lộ trình.

### 3.2 Khoá học & lớp

- **Vào lớp:**
  1. Vào `/app/classes`, bấm **Nhập mã lớp**, nhập mã giáo viên đưa.
  2. Sau khi vào lớp, khoá của lớp hiện ở `/courses`.
- **Học theo buổi:** mỗi thẻ "Buổi n" gồm Bài mới → Flashcard → Kiểm tra cuối buổi → Ôn lần 1, Ôn lần 2.
- **Bài học:** video, kiến thức, bài tập. Bài tập đạt **70%** mới mở bài sau.
- **Trong lớp:** xem thông báo lớp, nộp bài tập, xem điểm, gửi **phúc khảo** nếu không đồng ý điểm.

### 3.3 Luyện tập (`/app/practice`)

1. Chọn **TOEIC Part 1–7** hoặc **VSTEP Nghe / Đọc**.
2. Chọn số câu.
3. Làm bài: chấm ngay sau mỗi câu, có lời giải và script nghe.
4. Câu sai tự vào **Sổ tay lỗi sai**.

### 3.4 Thi thử (`/mock-tests`)

- Danh sách đề thật các năm:
  - TOEIC: ETS 2023 – 2026, Pass TOEIC.
  - VSTEP: đề 4 kỹ năng, 22 đề chỉ có Nghe.
  - Lọc theo năm / bộ đề / kỹ năng.
- Phòng thi:
  - đồng hồ đếm ngược, bảng số câu, đánh dấu câu;
  - tự lưu bài, mất mạng vẫn làm tiếp được;
  - bấm **Nộp bài** khi xong.
- **Kết quả** (`/app/mock-tests/:id/result`):
  - điểm quy đổi, tỉ lệ đúng từng Part;
  - xem lại từng câu kèm lời giải;
  - phân tích điểm yếu.
- Bài **Viết / Nói** của VSTEP được AI chấm sơ bộ, sau đó giáo viên chấm lại.

### 3.5 Ôn luyện

| Mục | Đường dẫn | Cách dùng |
|---|---|---|
| Sổ tay lỗi sai | `/app/mistakes` | Câu đã sai, phân loại nguyên nhân, làm lại |
| Lịch ôn ngắt quãng | `/app/review` | Ôn thẻ đến hạn mỗi ngày (thuật toán SM-2) |
| Luyện điểm yếu | `/app/drills` | Đề cấp tốc từ chủ điểm hay sai |
| Luyện Reading TOEIC | `/app/reading` | Part 5 theo chủ điểm, Speed Part 5, Part 7 theo dạng, mô phỏng 75 phút |
| Nghe chép chính tả | `/app/dictation` | 3 tab: **TOEIC** (gồm 50 bài đề ETS chia theo Part), **VSTEP**, **Video** (YouTube theo kênh) |
| Luyện dịch | `/app/translation` | Dịch câu Việt ↔ Anh theo bài |
| Sơ đồ tư duy | `/app/mindmap` | Mindmap từ vựng / ngữ pháp |

**Cách làm bài nghe chép chính tả:**
1. Bấm nghe câu.
2. Gõ lại câu nghe được, bấm Enter.
3. Hệ thống tô sai từng từ.
4. Bài video: hình được che sẵn vì có phụ đề, bấm vào để xem.

### 3.6 Từ vựng & Ngữ pháp

- **Từ vựng** (`/app/vocabulary`):
  - Chủ đề TOEIC, VSTEP và VSTEP B1 (10 chủ đề).
  - Flashcard: vuốt phải nghĩa là **đã nhớ**, vuốt trái nghĩa là **chưa nhớ**.
  - Bôi đen bất kỳ từ nào trên web để tra nghĩa, rồi bấm **Lưu**. Xem lại ở `/app/vocabulary/saved`.
- **Ngữ pháp** (`/app/grammar`):
  - Hơn 100 chủ điểm, chia nhóm Thì, Từ loại, Cấu trúc câu, Mệnh đề, Nâng cao, Viết thư & bài luận, Nói.
  - Mỗi chủ điểm có quy tắc, bảng công thức, ví dụ, lỗi hay gặp và **bài luyện**.
  - Bài luyện có câu trắc nghiệm, câu tìm lỗi sai và **câu tự gõ** (điền từ, viết lại câu, sắp xếp câu).
  - Câu tự gõ: nhập đáp án, bấm **Kiểm tra**. Hệ thống không phân biệt hoa thường và dấu câu cuối.

### 3.7 Viết & Nói

| Mục | Đường dẫn | Cách dùng |
|---|---|---|
| Luyện Viết | `/app/writing` | Chọn đề, viết bài (có đếm từ), nộp. AI chấm theo tiêu chí và gợi ý sửa |
| Luyện Nói | `/app/speaking` | Thu âm theo đề, nộp chấm |
| Hội thoại với AI | `/app/speaking` | Luyện nói theo tình huống |

### 3.8 Thành tích & gói VIP

- **Tiến độ & Phân tích** (`/app/progress`): biểu đồ điểm, **chuỗi chuyên cần**, thời gian học theo ngày, năng lực từng Part.
- **Huy hiệu** (`/app/achievements`), **Bảng vinh danh** (`/app/leaderboard`).
- **Nâng cấp VIP** (`/pricing` hoặc nút Nâng cấp):
  1. Chọn gói, có thể nhập mã giảm giá.
  2. Quét mã **VietQR** (MB Bank).
  3. Chuyển khoản **đúng số tiền** và **giữ nguyên nội dung chuyển khoản** (mã ORB…).
  4. Hệ thống tự kích hoạt gói trong vài giây qua SePay, đồng thời gửi thông báo.

---

## 4. Giáo viên (`/teacher`)

| Việc | Đường dẫn | Cách làm |
|---|---|---|
| Tổng quan | `/teacher/dashboard` | Lớp đang dạy, bài chờ chấm, học viên cần chú ý |
| Lớp học | `/teacher/classes` | Mở lớp theo khoá, lấy **mã lớp** gửi học viên, xem danh sách, đăng thông báo |
| Lịch dạy & điểm danh | `/teacher/schedule`, `/teacher/attendance` | Tạo buổi (link phòng online), điểm danh Có mặt / Vắng / Trễ |
| Giao bài | `/teacher/assignments?new=1` | Chọn lớp → loại bài (trắc nghiệm / Viết / Nói / bài trong khoá / đề thi) → hạn nộp |
| Chấm bài | `/teacher/grading` | Chấm Viết / Nói theo tiêu chí; có điểm AI gợi ý; nhận xét |
| Bảng điểm | `/teacher/gradebook` | Điểm từng học viên, xuất Excel |
| Thống kê | `/teacher/analytics` | Tỉ lệ nộp bài, tiến bộ của lớp |
| Thư viện | `/teacher/library/...` | Xem đề thi, đề Viết / Nói, ngữ pháp, nghe chép để giao bài |
| Soạn câu hỏi & đề | `/teacher/authoring` | Tạo câu hoặc nhập từ file Word, sau đó **gửi trưởng bộ môn duyệt** |
| Tài liệu | `/teacher/materials` | Đăng tài liệu / video cho lớp |

---

## 5. Trưởng bộ môn (`/head`)

| Việc | Đường dẫn |
|---|---|
| Tổng quan bộ môn | `/head/dashboard` |
| Giáo viên, lớp, học viên | `/head/teachers`, `/head/classes`, `/head/students` |
| **Duyệt nội dung** (câu hỏi, đề, bài giảng) | `/head/approvals` |
| Ngân hàng câu hỏi | `/head/question-bank` |
| Kiểm tra chấm bài của giáo viên | `/head/grading-review` |
| **Phúc khảo**: chấp nhận / từ chối khiếu nại điểm | `/head/complaints` |
| Lịch dạy & dự giờ | `/head/schedule` |
| Báo cáo so sánh lớp | `/head/reports` |

---

## 6. Quản trị viên (`/admin`)

| Việc | Đường dẫn | Ghi chú |
|---|---|---|
| Tài khoản | `/admin/users` | Tạo, khoá / mở, đổi vai trò, đặt lại mật khẩu, **Đổi gói** VIP cho học viên |
| Nội dung | `/admin/courses`, `/admin/questions`, `/admin/tests`, `/admin/skill-tags`, `/admin/learning` | Quản lý toàn bộ khoá, câu, đề, bài luyện |
| Lớp & bộ môn | `/admin/classes`, `/admin/departments` | |
| Tin tức | `/admin/blog` | Nháp / Xuất bản |
| Gói & thanh toán | `/admin/billing` | Gói, mã giảm giá, giao dịch; xác nhận tay nếu webhook lỗi |
| Hỗ trợ | `/admin/support` | Phiếu yêu cầu: quên mật khẩu, báo lỗi |
| Thông báo hàng loạt | `/admin/broadcasts` | Gửi tất cả hoặc theo vai trò |
| Nhật ký | `/admin/audit-logs` | Ai làm gì, lúc nào |
| Hệ thống | `/admin/system`, `/admin/analytics`, `/admin/settings` | Tình trạng dịch vụ, số liệu, cấu hình (tài khoản nhận tiền…) |

---

## 7. Thanh toán thật (SePay) — cấu hình một lần

1. Đăng ký **sepay.vn** và liên kết tài khoản MB **0779415348**.
2. Thêm webhook:
   - URL: `https://toeic-backend-sg.onrender.com/api/v1/billing/webhook/sepay`
   - Xác thực: **API Key**.
3. Trên Render, mở service `toeic-backend-sg` → Environment, thêm `SEPAY_API_KEY` = API Key ở bước 2.
4. Nếu webhook lỗi, admin vào `/admin/billing` và bấm **Xác nhận** giao dịch.

## 8. Câu hỏi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Trang tải lâu lần đầu | Máy chủ đang khởi động, chờ khoảng 1 phút |
| Không mở được mục lộ trình | Hoàn thành mục đang "Đang học" trước |
| Audio không phát | Tải lại trang (Ctrl+F5); kiểm tra trình duyệt không chặn tự phát |
| Nhiều ảnh / audio cùng lỗi một lúc | Kho Backblaze B2 vượt hạn mức miễn phí trong ngày. Audio/ảnh đề VSTEP và nghe chép tự chuyển sang nguồn gốc; tệp tải lên (ảnh đại diện, tài liệu) phải chờ hạn mức reset hoặc tăng hạn mức trong Backblaze (Caps & Alerts) |
| Không thấy khoá học | Cần vào lớp bằng mã lớp do giáo viên cấp |
| Đã chuyển khoản nhưng chưa có VIP | Kiểm tra đúng nội dung mã ORB…; nếu vẫn chưa có, gửi phiếu hỗ trợ kèm ảnh giao dịch |

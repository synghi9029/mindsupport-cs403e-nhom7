# Nền Tảng Tư Vấn và Hỗ Trợ Tâm Lý Trực Tuyến SHARE

> **Đồ án tốt nghiệp / Đồ án chuyên ngành Công nghệ Thông tin**  
> Hệ thống kết nối thân chủ với các chuyên gia tâm lý học lâm sàng, hỗ trợ tham vấn trực tuyến/trực tiếp, quản lý lịch hẹn, thanh toán giả lập Sandbox, đánh giá dịch vụ và kiểm duyệt nội dung chuyên môn.

---

## 1. Yêu Cầu Môi Trường & Công Nghệ

### 1.1. Công nghệ phát triển
- **Backend**: Node.js (v18+ hoặc v20+), Express.js `4.21.2`, module điều khiển `mysql2` `3.12.0` với Connection Pool (không dùng ORM nhằm tối ưu hiệu năng và kiểm soát chặt chẽ truy vấn SQL chuẩn hóa), thư viện `qrcode` `1.5.4` tạo mã QR thanh toán mô phỏng phía server.
- **Cơ sở dữ liệu**: MariaDB 10.4+ / MySQL 8.0+ (sử dụng tiện ích **XAMPP**, cổng mặc định `3306`, user `root`, mật khẩu trống). Bộ mã ký tự chuẩn: `utf8mb4`, collation `utf8mb4_unicode_ci`.
- **Bảo mật & Xác thực**: `bcryptjs` `2.4.3` băm mật khẩu bảo mật (salt round = 10), `jsonwebtoken` `9.0.2` lưu trong `httpOnly` cookie chống tấn công XSS đánh cắp phiên, HTTP Security Headers cơ bản (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), middleware kiểm soát truy cập dựa trên vai trò (RBAC - Role-Based Access Control) cho 3 nhóm đối tượng: `customer`, `expert`, `admin`.
- **Frontend**: Vanilla JavaScript (chuẩn ES6 Modules), cấu trúc HTML5 ngữ nghĩa, Vanilla CSS hiện đại (hỗ trợ Dark Mode, Responsive đa màn hình từ Desktop đến Mobile, nạp linh kiện dùng chung qua `fetch()`), biểu tượng Font Awesome 6.4 và Google Fonts (`Be Vietnam Pro`, `Outfit`).

### 1.2. Lưu ý vận hành quan trọng
- **Bắt buộc chạy qua máy chủ web**: Không mở trực tiếp các file `.html` bằng cách nhấp đúp từ File Explorer (giao thức `file:///`). Do ứng dụng sử dụng cơ chế nạp thành phần giao diện động (`fetch()`) và ES6 Modules, trình duyệt sẽ chặn yêu cầu vì lý do bảo mật CORS. Toàn bộ các trang phải được truy cập qua địa chỉ `http://localhost:3000`.
- **Kết nối mạng Internet**: Cần có kết nối Internet để trình duyệt tải các thư viện CDN (Font Awesome, Google Fonts).

---

## 2. Hướng Dẫn Cài Đặt và Khởi Chạy

### Bước 1: Cài đặt các gói phụ thuộc (Dependencies)
Mở cửa sổ dòng lệnh (PowerShell hoặc Terminal) tại thư mục gốc dự án (`D:\HoTroTamLy\TamLy`):
```bash
npm install
```

### Bước 2: Khởi động dịch vụ MySQL trong XAMPP
- Mở ứng dụng **XAMPP Control Panel**.
- Nhấn nút **Start** tại mục **MySQL** (đảm bảo hiển thị cổng màu xanh lá `3306`).

### Bước 3: Khởi tạo Cơ sở dữ liệu và Nạp dữ liệu mẫu (Seed)
Chạy script tự động thiết lập CSDL:
```bash
npm run db:setup
```
*Script sẽ tự động tạo cơ sở dữ liệu `tamly` (nếu chưa có), áp dụng schema thiết lập 11 bảng quan hệ chuẩn và nạp sẵn 10 tài khoản demo, các khung giờ rảnh trong 2 tuần tới, các lịch hẹn mẫu, bài viết và cấu hình hệ thống.*

### Bước 4: Khởi chạy máy chủ ứng dụng
```bash
# Chế độ phát triển (tự động tải lại khi sửa code với nodemon)
npm run dev

# Hoặc chế độ chạy thông thường
npm start
```
Sau khi màn hình thông báo máy chủ đã sẵn sàng, mở trình duyệt truy cập:
👉 **[http://localhost:3000](http://localhost:3000)**

---

## 3. Danh Sách Tài Khoản Demo

Hệ thống được thiết lập sẵn **10 tài khoản thử nghiệm thực tế** phục vụ buổi bảo vệ đồ án.  
Tất cả các tài khoản sử dụng chung **Mật khẩu demo**: `Share@2026`

| ID | Họ và tên | Email đăng nhập | Vai trò (`role`) | Trạng thái (`status`) | Duyệt chuyên gia (`approval_status`) | Chuyên khoa / Biểu phí phiên | Ghi chú tài khoản |
|:---:|---|---|:---:|:---:|:---:|---|---|
| **1** | Quản Trị Viên SHARE | `admin@sharevn.org` | `admin` | `active` | — | — | Toàn quyền quản trị hệ thống, duyệt chuyên gia, duyệt bài, khóa user, xem nhật ký kiểm toán. |
| **2** | Nguyễn Văn An | `khachhang@gmail.com` | `customer` | `active` | — | — | Thân chủ mẫu: đã có lịch hẹn đã hoàn thành, có lịch hẹn đã thanh toán và lịch sử đánh giá. |
| **3** | Jean Noel Christine | `jean.christine@sharevn.org` | `expert` | `active` | `approved` | Nhà phân tâm học & Tâm lý lâm sàng<br>• **800.000 VNĐ** | Chuyên gia cao cấp (18 năm KN): có sẵn 18 khung giờ rảnh trong 2 tuần tới, lịch hẹn đang chờ và đã hoàn tất. |
| **4** | Th.S Đoàn Thị Hương | `huong.doan@sharevn.org` | `expert` | `active` | `approved` | Tâm lý lâm sàng & Khủng hoảng gia đình<br>• **600.000 VNĐ** | Chuyên gia lâm sàng (12 năm KN): có sẵn 18 slot rảnh, phục vụ kịch bản đặt lịch và tham vấn gia đình. |
| **5** | TS. Nguyễn Thị Thu Hiền | `hien.nguyen@sharevn.org` | `expert` | `active` | `approved` | Tâm lý lâm sàng trẻ em & Vị thành niên<br>• **700.000 VNĐ** | Chuyên gia trị liệu trẻ em (15 năm KN): có sẵn 18 slot rảnh trong 2 tuần tới. |
| **6** | Th.S Thân Thị Mận | `man.than@sharevn.org` | `expert` | `active` | `approved` | Tâm lý Trẻ em & Học đường<br>• **550.000 VNĐ** | Chuyên gia tâm lý học đường (10 năm KN): có sẵn 18 slot rảnh trong 2 tuần tới. |
| **7** | Th.S Trần Quang Hùng | `hung.tran@sharevn.org` | `expert` | `active` | `pending` | Trị liệu Nhận thức Hành vi (CBT)<br>• **500.000 VNĐ** | **Tài khoản chờ duyệt**: Phục vụ kịch bản Admin xét duyệt và cấp phép hành nghề cho chuyên gia. |
| **8** | CN. Nguyễn Thị Lan | `lan.nguyen@sharevn.org` | `expert` | `active` | `rejected` | Tham vấn tâm lý học đường & Vị thành niên<br>• **400.000 VNĐ** | **Tài khoản bị từ chối**: Minh chứng tính năng từ chối có lý do giải trình trong hệ thống. |
| **9** | Th.S Lê Minh Anh | `minhanh.le@sharevn.org` | `expert` | `active` | `approved` | Tham vấn Hôn nhân, Gia đình & Tiền hôn nhân<br>• **500.000 VNĐ** | Chuyên gia hôn nhân – gia đình (7 năm KN): có sẵn 18 slot rảnh trong 2 tuần tới. |
| **10** | Th.S Phạm Đức Minh | `ducminh.pham@sharevn.org` | `expert` | `active` | `approved` | Tâm lý Học đường & Kỹ năng sống<br>• **450.000 VNĐ** | Chuyên gia kỹ năng sống & học đường (6 năm KN): có sẵn 18 slot rảnh trong 2 tuần tới. |

---

## 4. Cơ Cấu Cơ Sở Dữ Liệu (11 Bảng)

Cơ sở dữ liệu `tamly` được thiết kế chuẩn hóa quan hệ (3NF) với 11 bảng dữ liệu, khóa ngoại có ràng buộc toàn vẹn `ON DELETE RESTRICT` hoặc `ON DELETE SET NULL` và đánh chỉ mục (Index) tối ưu tìm kiếm:

| STT | Tên bảng dữ liệu | Số bản ghi mẫu (Seed) | Mô tả vai trò và chức năng chính |
|:---:|---|:---:|---|
| **1** | `users` | 10 | Quản lý tài khoản người dùng dùng chung (`role`: `customer`, `expert`, `admin`; `status`: `active`, `locked`). |
| **2** | `customer_profiles` | 1 | Hồ sơ thông tin cá nhân mở rộng của khách hàng (ngày sinh, giới tính, địa chỉ, tiểu sử). |
| **3** | `expert_profiles` | 8 | Hồ sơ chuyên môn của chuyên gia (chuyên khoa, số năm kinh nghiệm, bằng cấp, giá mỗi phiên, trạng thái duyệt `approval_status`). |
| **4** | `availability_slots` | 118 | Khung giờ làm việc của chuyên gia (`status`: `available`, `booked`, `locked`), tự động tính toán thời gian tương lai. |
| **5** | `appointments` | 11 | Thông tin lịch hẹn tham vấn (`service_type`: `online`/`offline`; `status`: `pending`, `confirmed`, `completed`, `cancelled`). |
| **6** | `payments` | 7 | Giao dịch thanh toán phí tham vấn mô phỏng Sandbox, tự động tính khấu trừ tỷ lệ hoa hồng nền tảng (`platform_fee`). |
| **7** | `reviews` | 4 | Đánh giá phản hồi của thân chủ (điểm từ 1 đến 5 sao và nhận xét) sau khi buổi tham vấn chuyển sang `completed`. |
| **8** | `posts` | 11 | Tin hoạt động (`activity`) và bài viết chuyên đề tâm lý (`topic`), hỗ trợ quy trình kiểm duyệt (`pending`, `approved`, `rejected`). |
| **9** | `contact_messages` | 2 | Hòm thư tin nhắn liên hệ từ khách vãng lai gửi qua biểu mẫu hỗ trợ (`status`: `pending`, `replied`). |
| **10** | `system_settings` | 6 | Cấu hình tham số hệ thống động (tỷ lệ phí nền tảng `platform_fee_percent`, số điện thoại hotline, thông tin tổ chức). |
| **11** | `activity_logs` | 3 | Nhật ký kiểm toán an toàn (ghi nhận mã thao tác, ID người thực hiện, chi tiết JSON và địa chỉ IP). |

---

## 5. Danh Sách Chi Tiết 54 API Endpoints Thực Tế

Toàn bộ 54 API endpoints được định nghĩa trong các tệp router tại thư mục `src/routes/` và nạp vào máy chủ tại `src/server.js`:

### 5.1. Nhóm Xác thực & Phiên làm việc (`/api/auth`)
*Định nghĩa tại `src/routes/auth.routes.js`*
- `POST /api/auth/register`: Đăng ký tài khoản mới cho thân chủ (`customer`) hoặc chuyên gia (`expert`, hỗ trợ kèm chuyên ngành, kinh nghiệm, bằng cấp).
- `POST /api/auth/login`: Xác thực tài khoản bằng email & mật khẩu, tạo mã băm kiểm tra và cấp phát JWT qua cookie `httpOnly`.
- `POST /api/auth/logout`: Đăng xuất khỏi hệ thống, thu hồi và xóa cookie phiên đăng nhập.
- `GET /api/auth/me`: Lấy thông tin tài khoản đang đăng nhập từ token JWT hợp lệ (`authenticate`).
- `POST /api/auth/forgot-password`: Gửi yêu cầu đặt lại mật khẩu và sinh mã xác thực OTP 6 chữ số (hiệu lực 10 phút, băm SHA-256, chống dò tìm email và giới hạn tần suất).
- `POST /api/auth/reset-password`: Xác thực mã OTP 6 chữ số (tối đa 5 lần nhập sai, dùng 1 lần) và cập nhật mật khẩu mới bằng `bcryptjs`.

### 5.2. Nhóm Chuyên gia Công Khai (`/api/experts`)
*Định nghĩa tại `src/routes/expert.routes.js`*
- `GET /api/experts`: Danh sách chuyên gia đã duyệt (`approved`), hỗ trợ tìm kiếm theo tên (`q`), lọc chuyên khoa (`specialty`), kinh nghiệm tối thiểu (`min_exp`), phân trang.
- `GET /api/experts/:id`: Xem hồ sơ chi tiết của chuyên gia (tiểu sử, học vị, kinh nghiệm, biểu phí tham vấn).
- `GET /api/experts/:id/slots`: Lấy danh sách các khung giờ còn trống (`available`) ở tương lai của một chuyên gia cụ thể.
- `GET /api/experts/:id/reviews`: Lấy danh sách các đánh giá, số sao và nhận xét công khai của chuyên gia.

### 5.3. Nhóm Bài Viết & Kiến Thức Tâm Lý (`/api/posts`)
*Định nghĩa tại `src/routes/post.routes.js`*
- `GET /api/posts`: Danh sách bài viết đã duyệt (`approved`), hỗ trợ lọc theo danh mục (`activity`/`topic`), từ khóa (`q`), phân trang.
- `GET /api/posts/my`: Lấy danh sách bài viết do chính người dùng hiện tại biên soạn (yêu cầu quyền `customer` hoặc `expert`).
- `POST /api/posts`: Tạo bài viết mới ở trạng thái chờ duyệt `pending` (yêu cầu quyền `customer` hoặc `expert`).
- `PUT /api/posts/:id`: Cập nhật nội dung bài viết của tác giả (nếu bài đã duyệt sẽ chuyển về `pending` để kiểm duyệt lại).
- `DELETE /api/posts/:id`: Xóa bài viết do tác giả quản lý.
- `GET /api/posts/:id`: Xem nội dung chi tiết bài viết công khai (đã duyệt).

### 5.4. Nhóm Quản Lý Lịch Hẹn (`/api/appointments`)
*Định nghĩa tại `src/routes/appointment.routes.js`*
- `POST /api/appointments`: Đặt lịch hẹn mới (thân chủ `customer`), kiểm tra tính khả dụng của slot, chống đặt trùng, chuyển slot sang `booked`.
- `GET /api/appointments/my`: Xem toàn bộ lịch sử hẹn của thân chủ đang đăng nhập kèm trạng thái thanh toán và liên kết đánh giá.
- `PATCH /api/appointments/:id/cancel`: Hủy lịch hẹn từ phía thân chủ, tự động hoàn trả slot trống nếu thỏa điều kiện thời gian.
- `PATCH /api/appointments/:id/status`: Chuyên gia cập nhật tiến trình lịch hẹn (`confirmed` kèm tùy chọn `meeting_link`, `completed`, `cancelled`).
- `PATCH /api/appointments/:id/meeting-link`: Chuyên gia gắn hoặc cập nhật link phòng họp trực tuyến (`https://...`) cho lịch hẹn `online` đã `confirmed`.

### 5.5. Nhóm Thanh Toán Giả Lập Sandbox (`/api/payments`)
*Định nghĩa tại `src/routes/payment.routes.js`*
- `GET /api/payments/preview/:appointmentId`: Xem trước bảng kê chi phí phiên tham vấn (tổng tiền, tỷ lệ phí sàn, phần chuyên gia thực nhận).
- `GET /api/payments/qr/:appointmentId`: Tạo ảnh mã QR thanh toán mô phỏng (data URL PNG bằng `qrcode`) kèm số tiền lấy từ server và mã tham chiếu `TLS-{appointmentId}` cho lịch hẹn đã `confirmed` và chưa thanh toán.
- `POST /api/payments`: Xử lý giao dịch thanh toán Sandbox, tính phí trên server và tạo bản ghi thanh toán `paid` cho lịch hẹn đã `confirmed`.

### 5.6. Nhóm Đánh Giá Dịch Vụ (`/api/reviews`)
*Định nghĩa tại `src/routes/review.routes.js`*
- `POST /api/reviews`: Thân chủ gửi đánh giá kèm xếp hạng 1-5 sao sau khi buổi tham vấn đã chuyển sang trạng thái `completed`.
- `GET /api/reviews/my`: Lấy danh sách các đánh giá do chính thân chủ đang đăng nhập đã gửi.
- `PATCH /api/reviews/:id`: Chỉnh sửa nội dung nhận xét hoặc số điểm sao đánh giá.
- `DELETE /api/reviews/:id`: Xóa đánh giá của thân chủ.

### 5.7. Nhóm Hồ Sơ Cá Nhân (`/api/profile`)
*Định nghĩa tại `src/routes/profile.routes.js`*
- `GET /api/profile`: Lấy thông tin hồ sơ người dùng đang đăng nhập (kèm thông tin chuyên gia nếu role=`expert`).
- `PUT /api/profile`: Cập nhật thông tin cá nhân (họ tên, điện thoại, tiểu sử, chuyên khoa, biểu phí; chuyên gia `rejected` tự động chuyển về `pending` để xét duyệt lại).
- `POST /api/profile/avatar`: Tải lên ảnh đại diện trực tiếp (kiểm tra magic bytes JPG/PNG/WebP, giới hạn 2MB, lưu tại `public/images/uploads/` và tự dọn ảnh cũ).
- `PATCH /api/profile/password`: Đổi mật khẩu đăng nhập (xác minh mật khẩu hiện tại bằng bcrypt trước khi lưu mật khẩu mới).

### 5.8. Nhóm Tin Nhắn Liên Hệ (`/api/contact`)
*Định nghĩa tại `src/routes/contact.routes.js`*
- `POST /api/contact`: Gửi biểu mẫu thông tin liên hệ / góp ý từ khách vãng lai (áp dụng giới hạn tần suất 5 lượt gửi/giờ/địa chỉ IP).
- `GET /api/settings/public`: Lấy cấu hình hiển thị công khai (`site_name`, `contact_email`, `hotline`, `address`, `site_description`) để đồng bộ ra giao diện chung (không trả phí nền tảng nội bộ).

### 5.9. Nhóm Đăng Ký Khung Giờ Làm Việc Chuyên Gia (`/api/availability`)
*Định nghĩa tại `src/routes/expert-slot.routes.js`*
- `GET /api/availability`: Lấy danh sách các slot làm việc của chuyên gia đang đăng nhập.
- `POST /api/availability`: Đăng ký thêm các khung giờ rảnh mới (hỗ trợ kiểm tra tránh chồng chéo khung giờ).
- `PATCH /api/availability/:id`: Cập nhật trạng thái slot làm việc (`available`, `locked`).
- `DELETE /api/availability/:id`: Xóa slot làm việc chưa phát sinh lịch hẹn.

### 5.10. Nhóm Báo Cáo Thống Kê Chuyên Gia (`/api/expert`)
*Định nghĩa tại `src/routes/expert-dashboard.routes.js`*
- `GET /api/expert/appointments`: Xem danh sách tất cả các lịch hẹn của chuyên gia (lọc theo ngày, trạng thái).
- `GET /api/expert/income`: Báo cáo chi tiết thu nhập thực nhận sau khi đã khấu trừ phí nền tảng theo quy định.
- `GET /api/expert/stats`: Thống kê tổng hợp số phiên đã thực hiện, điểm đánh giá trung bình và tổng thu nhập lũy kế.

### 5.11. Nhóm Quản Trị Hệ Thống (`/api/admin`)
*Định nghĩa tại `src/routes/admin.routes.js`*
- `GET /api/admin/ping`: Kiểm tra quyền truy cập và tình trạng hoạt động của module quản trị.
- `GET /api/admin/users`: Lấy danh sách toàn bộ người dùng hệ thống (tìm kiếm, lọc theo vai trò và trạng thái khóa/mở).
- `PATCH /api/admin/users/:id/status`: Khóa hoặc kích hoạt lại tài khoản người dùng (`active` / `locked`).
- `GET /api/admin/experts`: Lấy danh sách hồ sơ chuyên gia cần kiểm duyệt (lọc theo `approval_status`: `pending`, `approved`, `rejected`).
- `PATCH /api/admin/experts/:id/approval`: Phê duyệt hoặc từ chối cấp phép chuyên gia (bắt buộc nêu lý do nếu từ chối).
- `GET /api/admin/posts`: Danh sách toàn bộ bài viết trong hệ thống phục vụ kiểm duyệt.
- `PATCH /api/admin/posts/:id/review`: Duyệt xuất bản (`approved`) hoặc từ chối bài viết (`rejected` kèm lý do giải trình).
- `GET /api/admin/messages`: Xem danh sách tin nhắn liên hệ từ thân chủ và khách hàng vãng lai.
- `PATCH /api/admin/messages/:id`: Đánh dấu tin nhắn liên hệ đã được xử lý / phản hồi (`replied`).
- `GET /api/admin/settings`: Xem toàn bộ cấu hình tham số hệ thống hiện hành.
- `PATCH /api/admin/settings/:key`: Cập nhật tham số cấu hình (tỷ lệ phần trăm phí sàn, hotline...).
- `GET /api/admin/logs`: Truy xuất nhật ký kiểm toán hệ thống (`activity_logs`) phục vụ giám sát bảo mật.
- `GET /api/admin/stats`: Thống kê tổng quan số liệu hệ thống hiển thị bảng điều khiển Dashboard.

---

## 6. Cấu Trúc Thư Mục Dự Án

```
D:\HoTroTamLy\TamLy\
├── database/                    # CSDL SQL thuần
│   ├── schema.sql               # Cấu trúc DDL tạo 11 bảng quan hệ
│   └── seed.sql                 # Dữ liệu mẫu khởi tạo chuẩn hóa
├── public/                      # Giao diện người dùng Web tĩnh (30 trang)
│   ├── css/                     # Định kiểu CSS thuần (style.css, header-auth.css, các CSS theo từng khu vực)
│   ├── images/                  # Thư viện hình ảnh, avatar, logo
│   ├── js/                      # JavaScript xử lý nghiệp vụ frontend (ES6)
│   ├── components/              # Các thành phần giao diện nạp động (header, footer, modal...)
│   ├── admin/                   # 7 trang giao diện phân hệ Quản trị viên
│   ├── customer/                # 5 trang giao diện phân hệ Khách hàng / Thân chủ
│   ├── expert/                  # 6 trang giao diện phân hệ Chuyên gia tâm lý
│   ├── index.html               # Trang chủ chính
│   ├── experts.html             # Danh sách chuyên gia
│   ├── expert-detail.html       # Chi tiết chuyên gia & đặt lịch
│   ├── posts.html               # Danh sách tin tức & chuyên đề
│   ├── post-detail.html         # Chi tiết bài viết tâm lý
│   ├── booking.html             # Giao diện đặt lịch tham vấn
│   ├── contact.html             # Giao diện gửi liên hệ
│   ├── dao-tao-tam-ly.html      # Giới thiệu dịch vụ Đào tạo chuyên sâu tâm lý
│   ├── ky-nang-song.html        # Giới thiệu dịch vụ Đào tạo kỹ năng sống
│   ├── lop-tien-hon-nhan.html   # Giới thiệu dịch vụ Lớp học tiền hôn nhân
│   ├── login.html               # Đăng nhập hệ thống
│   └── register.html            # Đăng ký tài khoản mới
├── scripts/                     # Kịch bản bảo trì & kiểm thử tự động
│   ├── setup-db.js              # Script thiết lập CSDL tự động
│   ├── run-all-tests.js         # Bộ điều phối chạy tuần tự 11 bài kiểm thử
│   ├── check-imports.js         # Kiểm tra liên kết tệp & import module
│   ├── audit-innerhtml.js       # Rà soát lỗ hổng DOM XSS ở frontend
│   └── test-*.js                # Các bài test nghiệp vụ chi tiết
├── src/                         # Mã nguồn máy chủ Backend (Node.js/Express)
│   ├── config/                  # Kết nối CSDL (db.js)
│   ├── controllers/             # Bộ điều hướng tiếp nhận yêu cầu HTTP
│   ├── middlewares/             # Middleware xác thực JWT, RBAC, Rate-limit, Error Handler
│   ├── routes/                  # Định tuyến 11 module API
│   ├── services/                # Tầng nghiệp vụ xử lý logic và truy vấn SQL thuần
│   ├── utils/                   # Hàm tiện ích (ghi log kiểm toán, chuẩn hóa dữ liệu)
│   └── server.js                # Điểm khởi chạy ứng dụng chính
├── package.json                 # Cấu hình dự án & kịch bản kiểm thử
└── .gitignore                   # Cấu hình loại trừ tệp tạm, môi trường
```

---

## 7. Các Lệnh Kiểm Thử Hệ Thống (Automated Test Suites)

Dự án cung cấp bộ công cụ kiểm thử tự động toàn diện giúp xác nhận tính ổn định và tính toàn vẹn của mã nguồn:

| Lệnh thực thi | Mục tiêu kiểm thử | Quy mô ca kiểm thử |
|---|---|:---:|
| `npm run test:all` (hoặc `npm test`) | Chạy tuần tự toàn bộ 11 bộ kiểm thử và kiểm tra tính dọn dẹp của `activity_logs`. | **219 ca PASS (0 FAIL)** |
| `npm run check:imports` | Kiểm tra tính chính xác của đường dẫn module, các hàm import/export trong backend và frontend. | **1 ca PASS** |
| `npm run audit:innerhtml` | Quét toàn bộ mã nguồn HTML/JS để rà soát các điểm gán HTML nguy hiểm (phòng chống DOM XSS). | **Toàn bộ thư mục `public/` (0 vi phạm)** |
| `npm run test:auth` | Kiểm tra quy trình đăng ký, đăng nhập bcrypt, cấp phát JWT qua cookie, cơ chế khóa tài khoản và phân quyền. | **20 ca PASS** |
| `npm run test:public` | Kiểm tra API công khai chuyên gia, bài viết, phân trang, lọc dữ liệu và che giấu trường nhạy cảm (`password_hash`). | **15 ca PASS** |
| `npm run test:pages` | Kiểm tra tính toàn vẹn của trang `login.html`, `register.html`, các trường nhập liệu và liên kết tài nguyên. | **33 ca PASS** |
| `npm run test:customer` | Kiểm tra đặt lịch hẹn, cơ chế chống đặt trùng slot, hủy hẹn và hoàn trả slot rảnh tự động. | **28 ca PASS** |
| `npm run test:reviews` | Kiểm tra quy trình viết đánh giá (1-5 sao), ràng buộc chỉ đánh giá khi lịch đã `completed`, sửa/xóa đánh giá. | **16 ca PASS** |
| `npm run test:profile` | Kiểm tra lấy và cập nhật thông tin cá nhân, hồ sơ chuyên môn, đổi mật khẩu bảo mật qua bcrypt. | **12 ca PASS** |
| `npm run test:contact` | Kiểm tra gửi tin nhắn liên hệ, kiểm tra định dạng email/số điện thoại và cơ chế giới hạn tần suất (Rate limit). | **6 ca PASS** |
| `npm run test:expert` | Kiểm tra quản lý ca làm việc của chuyên gia, cập nhật tiến trình lịch hẹn và báo cáo phân chia doanh thu (15% phí sàn). | **43 ca PASS** |
| `npm run test:admin` | Kiểm tra quyền quản trị: duyệt/từ chối chuyên gia, khóa tài khoản, duyệt bài viết, đổi cài đặt và ghi log kiểm toán. | **30 ca PASS** |
| `npm run test:posts` | Kiểm tra quy trình quản lý bài viết của người dùng, kiểm duyệt xuất bản và chống chèn mã độc XSS. | **15 ca PASS** |

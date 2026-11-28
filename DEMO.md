# Kịch Bản Trình Diễn & Bảo Vệ Đồ Án (DEMO.md)

> **Đồ án**: Nền Tảng Tư Vấn và Hỗ Trợ Tâm Lý Trực Tuyến SHARE  
> **Tài liệu hướng dẫn thực hành demo trực tiếp trước Hội đồng chấm bảo vệ đồ án**  
> Mọi bước thực hiện dưới đây được xây dựng dựa trên dữ liệu thật trong CSDL và mã nguồn backend/frontend đang hoạt động tại cổng `http://localhost:3000`.

---

## 1. Chuẩn Bị Trước Buổi Bảo Vệ

### 1.1. Khởi động hệ thống
1. Mở **XAMPP Control Panel**, bấm **Start** dịch vụ **MySQL** (cổng `3306`).
2. Mở cửa sổ terminal tại thư mục dự án (`D:\HoTroTamLy\TamLy`):
   ```bash
   # Thiết lập lại CSDL chuẩn (nếu cần reset về trạng thái gốc)
   npm run db:setup

   # Khởi chạy máy chủ web
   npm run dev
   ```
3. Mở trình duyệt web (Google Chrome / Microsoft Edge) truy cập: **`http://localhost:3000`**.

### 1.2. Bảng tài khoản tra cứu nhanh trong lúc thuyết minh
*Tất cả 10 tài khoản sử dụng chung **Mật khẩu demo**: `Share@2026`*

| STT | Email đăng nhập | Vai trò | Mục đích minh họa chính |
|:---:|---|:---:|---|
| **1** | `admin@sharevn.org` | `admin` | Trình diễn duyệt chuyên gia, duyệt bài viết, khóa tài khoản, xem thống kê & nhật ký kiểm toán. |
| **2** | `khachhang@gmail.com` | `customer` | Trình diễn tìm kiếm, đặt lịch hẹn, thanh toán giả lập Sandbox, viết đánh giá và chỉnh sửa hồ sơ. |
| **3** | `jean.christine@sharevn.org` | `expert` | Chuyên gia cao cấp (`approved`, 18 năm KN): xác nhận lịch hẹn, mở thêm ca rảnh, xem báo cáo thu nhập thực nhận. |
| **4** | `huong.doan@sharevn.org` | `expert` | Chuyên gia lâm sàng (`approved`, 12 năm KN): xem danh sách ca rảnh, quản lý lịch hẹn gia đình. |
| **5** | `hien.nguyen@sharevn.org` | `expert` | Chuyên gia tâm lý trẻ em (`approved`, 15 năm KN): minh họa đa dạng chuyên khoa trên hệ thống. |
| **6** | `man.than@sharevn.org` | `expert` | Chuyên gia tâm lý học đường (`approved`, 10 năm KN): minh họa dữ liệu chuyên môn. |
| **7** | `hung.tran@sharevn.org` | `expert` | **Chuyên gia chờ duyệt (`pending`)**: minh họa quy trình thẩm định và cấp phép của Admin. |
| **8** | `lan.nguyen@sharevn.org` | `expert` | **Chuyên gia bị từ chối (`rejected`)**: minh họa tính minh bạch có lý do từ chối giải trình. |
| **9** | `minhanh.le@sharevn.org` | `expert` | Chuyên gia hôn nhân – gia đình & tiền hôn nhân (`approved`, 7 năm KN): minh họa lọc chuyên khoa & mốc kinh nghiệm 5–10 năm. |
| **10** | `ducminh.pham@sharevn.org` | `expert` | Chuyên gia tâm lý học đường & kỹ năng sống (`approved`, 6 năm KN): minh họa lọc chuyên khoa học đường & biểu phí phổ thông. |

---

## 2. Kịch Bản 1: Khách Vãng Lai & Trải Nghiệm Công Khai (Guest)

*Mục tiêu: Chứng minh giao diện người dùng chuyên nghiệp, chuẩn responsive, hỗ trợ chế độ tối (Dark Mode) và khả năng tra cứu thông tin chuyên môn minh bạch mà không bắt buộc đăng nhập.*

### Bước 1: Khám phá Trang chủ (`/index.html`)
- **Thao tác**: Truy cập `http://localhost:3000`.
- **Thuyết minh**:
  - Giao diện thiết kế theo nhận diện của Trung tâm SHARE với tone màu xanh ngọc (Teal) dịu mắt, đạt chuẩn tương phản WCAG AA, phù hợp với tâm lý học lâm sàng.
  - Nhấp vào biểu tượng **Mặt trăng / Mặt trời** trên thanh công cụ trên cùng (`top-bar`) để chuyển đổi mượt mà giữa **Giao diện sáng** và **Chế độ tối (Dark Mode)**.
  - Cuộn trang xem các khối nội dung: Khối giới thiệu sứ mệnh, 4 dịch vụ trọng tâm, danh sách 4 chuyên gia tiêu biểu được tải động từ CSDL qua API `GET /api/experts?limit=4` (lưới 2×2 cân đối), và các bài viết mới nhất từ API `GET /api/posts`.

### Bước 2: Tìm kiếm & Lọc chuyên gia tâm lý (`/experts.html`)
- **Thao tác**: Nhấp vào menu **"Chuyên Gia"** trên thanh điều hướng.
- **Thuyết minh**:
  - Trang danh sách chỉ hiển thị các chuyên gia có trạng thái `approval_status = 'approved'` (6 chuyên gia hiển thị dạng lưới 3 cột × 2 hàng cân đối). Chuyên gia `pending` (Trần Quang Hùng) và `rejected` (Nguyễn Thị Lan) hoàn toàn được bảo vệ và không lộ diện ở trang công khai.
  - **Thử nghiệm bộ lọc**:
    - Nhập từ khóa: `"Jean"` -> Danh sách lập tức lọc chuyên gia Jean Noel Christine.
    - Chọn chuyên khoa: `"Khủng hoảng gia đình"` -> Danh sách hiển thị 2 chuyên gia (Th.S Đoàn Thị Hương & Th.S Lê Minh Anh); chọn `"Tâm lý học đường"` -> 2 chuyên gia (Th.S Thân Thị Mận & Th.S Phạm Đức Minh).
    - Lọc số năm kinh nghiệm: Chọn `"Từ 5 năm"` (6 chuyên gia) -> `"Từ 10 năm"` (4 chuyên gia) -> `"Từ 15 năm"` (2 chuyên gia).

### Bước 3: Xem chi tiết chuyên gia & Lịch rảnh thực tế (`/expert-detail.html?id=3`)
- **Thao tác**: Bấm nút **"Xem chi tiết"** trên thẻ của chuyên gia Jean Noel Christine.
- **Thuyết minh**:
  - Trang hiển thị đầy đủ: Học hàm học vị, số năm kinh nghiệm (18 năm), biểu phí minh bạch (800.000 VNĐ / phiên 60 phút).
  - Khối **"Lịch làm việc còn trống"**: Hiển thị danh sách các slot thời gian ở tương lai gần tính từ ngày hiện tại (mỗi chuyên gia có sẵn 18 slot tương lai hợp lý từ 8h đến 17h).
  - Khối **"Đánh giá từ thân chủ"**: Hiển thị điểm số trung bình (sao vàng) kèm nhận xét chân thực từ những khách hàng đã hoàn thành buổi tham vấn trước đó.

### Bước 4: Kiểm tra cơ chế bảo vệ phân quyền khi đặt lịch
- **Thao tác**: Nhấp nút **"Đặt lịch hẹn ngay"** khi chưa đăng nhập.
- **Thuyết minh**: Hệ thống thông báo thân chủ cần đăng nhập để bảo mật thông tin hồ sơ y tế, sau đó tự động điều hướng sang trang `login.html`.

### Bước 5: Đọc bài viết tâm lý & Modal đọc sách không tải lại trang (`/posts.html`)
- **Thao tác**: Nhấp menu **"Bài Viết"**.
- **Thuyết minh**:
  - Hỗ trợ phân loại bài viết theo 2 danh mục: **Tin hoạt động** (`activity`) và **Bài viết chuyên đề** (`topic`).
  - Bấm nút **"Đọc nhanh"** tại bất kỳ bài viết nào: Cửa sổ Modal hiện lên mượt mà, định dạng phông chữ tối ưu cho trải nghiệm đọc (`article-reader-modal.html`), không làm mất ngữ cảnh duyệt trang của người dùng.
  - Bấm vào tiêu đề bài viết để mở trang chi tiết đầy đủ (`/post-detail.html?id=...`).

### Bước 6: Gửi biểu mẫu liên hệ công khai (`/contact.html`)
- **Thao tác**: Vào trang **"Liên Hệ"**, điền họ tên, email, tiêu đề và lời nhắn, bấm **"Gửi tin nhắn"**.
- **Thuyết minh**: Dữ liệu được ghi nhận vào bảng `contact_messages` và áp dụng middleware giới hạn tần suất (Rate-limit: tối đa 5 lượt gửi/giờ/IP) để ngăn chặn hành vi spam biểu mẫu.

---

## 3. Kịch Bản 2: Thân Chủ / Khách Hàng (`customer` - Nguyễn Văn An)

*Mục tiêu: Minh họa luồng nghiệp vụ cốt lõi: Đặt lịch tham vấn -> Thanh toán Sandbox -> Quản lý lịch hẹn -> Đánh giá dịch vụ.*

### Bước 1: Đăng nhập tài khoản thân chủ
- **Thao tác**: Vào `/login.html`, nhập:
  - **Email**: `khachhang@gmail.com`
  - **Mật khẩu**: `Share@2026` *(có nút con mắt hiện/ẩn mật khẩu và liên kết "Quên mật khẩu?" mở modal hướng dẫn liên hệ quản trị viên)*.
  - Bấm **"Đăng Nhập"**.
- **Thuyết minh**:
  - API `POST /api/auth/login` kiểm tra mật khẩu bằng `bcrypt.compare`.
  - Khi hợp lệ, máy chủ cấp token JWT chứa payload `{ id: 2, role: 'customer' }` lưu vào cookie `httpOnly` tên `token` với cờ bảo mật `SameSite=Lax`.
  - Header trang web lập tức cập nhật: Ẩn nút Đăng nhập/Đăng ký, hiển thị ảnh đại diện và menu cá nhân của thân chủ Nguyễn Văn An.

### Bước 2: Đặt lịch hẹn mới
- **Thao tác**: Vào trang chuyên gia Jean Noel Christine (`/expert-detail.html?id=3`) hoặc trang Đặt lịch (`/booking.html`).
  1. Chọn chuyên gia: **Jean Noel Christine**.
  2. Chọn một khung giờ rảnh còn trống (`available slot`).
  3. Chọn hình thức: **Tham vấn Trực tuyến (Online qua Zoom/Google Meet)** hoặc **Trực tiếp tại văn phòng**.
  4. Nhập ghi chú chia sẻ: *"Tôi đang gặp áp lực công việc và rối loạn giấc ngủ kéo dài..."*
  5. Bấm nút **"Xác Nhận Đặt Lịch"**.
- **Thuyết minh**:
  - API `POST /api/appointments` thực thi trong Transaction: Kiểm tra slot còn trống không, kiểm tra thân chủ có bị trùng giờ không.
  - Ngay lập tức đổi trạng thái slot thành `booked` để ngăn chặn người khác đặt đè (Race Condition), tạo bản ghi cuộc hẹn mới với trạng thái ban đầu là `pending`.
  - Hệ thống tự động chuyển hướng sang trang thanh toán.

### Bước 3: Xem trước biểu phí & Thanh toán QR mô phỏng Sandbox (`/customer/payment.html`)
- **Thao tác**: Với lịch hẹn đã được chuyên gia xác nhận (`confirmed`), bấm thanh toán để xem bảng chi tiết trên màn hình:
  - Giá phiên tham vấn: **800.000 VNĐ**
  - Phí dịch vụ nền tảng (15%): **120.000 VNĐ**
  - Chuyên gia thực nhận: **680.000 VNĐ**
  - Số tiền thân chủ cần thanh toán: **800.000 VNĐ**
  - Bấm hiển thị **Mã QR thanh toán mô phỏng** (`GET /api/payments/qr/:appointmentId`, mã tham chiếu `TLS-{id}`), sau đó bấm nút **"Xác Nhận Thanh Toán Mô Phỏng"**.
- **Thuyết minh**:
  - API `GET /api/payments/qr/:appointmentId` sinh ảnh QR trực tiếp trên server bằng thư viện `qrcode` với số tiền lấy từ CSDL.
  - API `POST /api/payments` xử lý giao dịch Sandbox: Ghi nhận bản ghi thanh toán `paid` vào bảng `payments` và ngăn chặn thanh toán trùng (HTTP 409).
  - Màn hình hiện thông báo thanh toán thành công và cung cấp nút chuyển về trang quản lý lịch hẹn.

### Bước 4: Quản lý lịch hẹn cá nhân (`/customer/appointments.html`)
- **Thao tác**: Vào menu cá nhân -> chọn **"Lịch Hẹn Của Tôi"**.
- **Thuyết minh**:
  - Danh sách chia thành các tab trực quan: Tất cả, Đang chờ, Đã xác nhận, Đã hoàn thành, Đã hủy.
  - Ca vừa đặt hiển thị rõ trạng thái: **"Đã Xác Nhận (Đã Thanh Toán)"**.
  - Đối với các lịch hẹn tương lai, có sẵn nút **"Hủy Lịch"**: Khi thân chủ bấm hủy, API `PATCH /api/appointments/:id/cancel` sẽ hoàn trả slot làm việc về lại trạng thái `available` cho người khác đăng ký.

### Bước 5: Viết đánh giá & Chấm sao dịch vụ (`/customer/reviews.html`)
- **Thao tác**: Chuyển sang mục **"Đánh Giá Của Tôi"**.
- **Thuyết minh**:
  - Hệ thống kiểm soát nghiệp vụ chặt chẽ: Thân chủ **chỉ có thể** đánh giá những buổi hẹn đã có trạng thái `completed`.
  - Tại một cuộc hẹn đã hoàn tất của chuyên gia Th.S Đoàn Thị Hương: Chọn số sao (5 sao ⭐⭐⭐⭐⭐), nhập nhận xét: *"Bác sĩ Hương rất tận tâm, lắng nghe và đưa ra bài tập nhận thức giúp tôi giải tỏa lo âu rất nhiều."* -> Bấm **"Gửi Đánh Giá"**.
  - Sau khi gửi, thân chủ có quyền chỉnh sửa nội dung hoặc xóa đánh giá của chính mình.

### Bước 6: Cập nhật hồ sơ & Đổi mật khẩu (`/customer/profile.html`)
- **Thao tác**: Mở trang **"Hồ Sơ Cá Nhân"**.
- **Thuyết minh**: Thân chủ có thể cập nhật số điện thoại, ngày sinh, giới tính. Tại tab Đổi mật khẩu, hệ thống bắt buộc nhập mật khẩu cũ để xác thực qua bcrypt trước khi lưu mật khẩu mới.

---

## 4. Kịch Bản 3: Chuyên Gia Tâm Lý (`expert` - Jean Noel Christine)

*Mục tiêu: Trình diễn giao diện làm việc độc lập của chuyên gia: Quản lý phiên tham vấn, quản lý ca làm việc, theo dõi doanh thu và biên soạn bài viết chuyên môn.*

### Bước 1: Đăng nhập tài khoản chuyên gia
- **Thao tác**: Đăng xuất tài khoản khách hàng, đăng nhập bằng:
  - **Email**: `jean.christine@sharevn.org`
  - **Mật khẩu**: `Share@2026`
- **Thuyết minh**: Header tự động nhận diện vai trò `expert`, menu chuyển hướng tương ứng sang bảng điều khiển chuyên gia.

### Bước 2: Quản lý lịch hẹn & Cập nhật tiến trình phiên tham vấn (`/expert/appointments.html`)
- **Thao tác**: Mở trang **"Lịch Tham Vấn"**.
- **Thuyết minh**:
  - Chuyên gia thấy danh sách thân chủ đã đặt lịch hẹn cùng thông tin liên hệ và ghi chú bệnh án ban đầu.
  - Chuyên gia có thể bấm nút **"Xác nhận ca hẹn"** (`confirmed`) hoặc sau khi kết thúc buổi làm việc, bấm **"Đánh dấu Hoàn Thành"** (`completed`).
  - Việc đánh dấu `completed` là điều kiện kích hoạt để thân chủ được phép viết đánh giá dịch vụ.

### Bước 3: Đăng ký & Quản lý khung giờ rảnh (`/expert/availability.html`)
- **Thao tác**: Vào trang **"Quản Lý Lịch Rảnh"**.
- **Thuyết minh**:
  - Chuyên gia chủ động chọn ngày và khung giờ (ví dụ: 09:00 - 10:00 ngày mai) -> bấm **"Thêm Khung Giờ"**.
  - API `POST /api/availability` kiểm tra tránh trùng lặp với các slot đã có.
  - Chuyên gia có thể chủ động khóa tạm thời (`locked`) hoặc xóa các slot trống khi có công việc đột xuất. Các slot đã có khách đặt (`booked`) sẽ được bảo vệ, không thể xóa tùy tiện.

### Bước 4: Báo cáo thu nhập & Minh bạch tài chính (`/expert/income.html`)
- **Thao tác**: Vào trang **"Báo Cáo Thu Nhập"**.
- **Thuyết minh**:
  - Bảng thống kê hiển thị từng ca tham vấn thành công:
    - Cột Tổng giá trị ca: `800.000 VNĐ`
    - Cột Khấu trừ phí nền tảng (15%): `120.000 VNĐ`
    - Cột Thu nhập thực nhận của chuyên gia: `680.000 VNĐ`
  - Thể hiện tính minh bạch, nhất quán với tỷ lệ cấu hình hệ thống `platform_fee_percent` do Quản trị viên ban hành.

### Bước 5: Bảng thống kê hoạt động chuyên gia (`/expert/stats.html`)
- **Thao tác**: Xem các thẻ chỉ số KPI: Tổng số ca tham vấn đã thực hiện, tỷ lệ hoàn thành buổi hẹn, điểm đánh giá trung bình từ thân chủ (ví dụ: 4.8 / 5.0 ⭐).

### Bước 6: Đăng bài viết chuyên đề kiến thức (`/expert/posts.html`)
- **Thao tác**: Bấm **"Viết Bài Mới"**, nhập tiêu đề: *"Cách nhận diện và phòng ngừa kiệt sức cảm xúc (Burnout)"*, chọn danh mục **Bài viết chuyên đề**, soạn tóm tắt và nội dung, bấm **"Đăng Bài"**.
- **Thuyết minh**: Bài viết được tạo với trạng thái `pending` (chờ duyệt). Bài viết này chưa xuất hiện trên trang chủ công khai cho đến khi được Quản trị viên thẩm định nội dung.

---

## 5. Kịch Bản 4: Quản Trị Viên Hệ Thống (`admin` - Quản Trị Viên SHARE)

*Mục tiêu: Trình diễn quyền lực trung tâm của hệ thống: Phê duyệt chuyên gia, kiểm duyệt bài viết, kiểm soát tài khoản, cấu hình tỷ lệ sàn và kiểm toán an toàn.*

### Bước 1: Đăng nhập tài khoản Quản trị viên
- **Thao tác**: Đăng xuất, đăng nhập bằng:
  - **Email**: `admin@sharevn.org`
  - **Mật khẩu**: `Share@2026`
- **Thuyết minh**: Menu header xuất hiện lối tắt vào **"Quản Trị Viên"** (`/admin/dashboard.html`). Nếu tài khoản không phải `admin` cố tình gõ URL này, middleware RBAC sẽ chặn lại và trả mã lỗi `403 Forbidden`.

### Bước 2: Bảng điều khiển trung tâm Dashboard (`/admin/dashboard.html`)
- **Thao tác**: Xem tổng quan hệ thống:
  - Tổng số người dùng: **10 tài khoản**.
  - Số chuyên gia đã cấp phép: **6 chuyên gia**.
  - Tổng số lịch hẹn đã tạo: **11 cuộc hẹn**.
  - Biểu đồ thống kê doanh thu và tỷ lệ tăng trưởng.

### Bước 3: Xét duyệt hồ sơ chuyên gia hành nghề (`/admin/experts.html`)
- **Thao tác 1 (Phê duyệt chuyên gia mới)**:
  - Xem danh sách tab **"Chờ xét duyệt"**: Thấy hồ sơ của **Th.S Trần Quang Hùng** (`hung.tran@sharevn.org`, chuyên khoa CBT, 8 năm kinh nghiệm).
  - Bấm nút **"Phê Duyệt"**: Trạng thái chuyển sang `approved`.
  - **Kiểm chứng tức thì**: Mở tab ẩn danh truy cập `/experts.html`, chuyên gia Trần Quang Hùng lập tức xuất hiện trong danh bạ chuyên gia công khai.
- **Thao tác 2 (Minh chứng chuyên gia bị từ chối)**:
  - Xem tab **"Bị từ chối"**: Thấy hồ sơ của **CN. Nguyễn Thị Lan** (`lan.nguyen@sharevn.org`).
  - Thuyết minh: Nhấp xem lý do từ chối đã lưu trong CSDL: *"Hồ sơ chưa đáp ứng tiêu chuẩn tối thiểu 5 năm kinh nghiệm thực hành lâm sàng và chưa có chứng chỉ hành nghề độc lập theo quy chế SHARE."*

### Bước 4: Kiểm duyệt bài viết cộng đồng (`/admin/posts.html`)
- **Thao tác**: Xem danh sách bài viết đang chờ duyệt (`status = 'pending'`).
- **Thuyết minh**: Quản trị viên kiểm tra nội dung bài viết xem có đảm bảo tính khoa học và đạo đức tham vấn hay không. Có thể bấm **"Duyệt Xuất Bản"** (`approved`) để bài hiển thị lên trang tin công khai hoặc **"Từ Chối"** (`rejected`) kèm lý do chỉnh sửa.

### Bước 5: Quản lý người dùng & Khóa tài khoản vi phạm (`/admin/users.html`)
- **Thao tác**:
  - Tìm kiếm tài khoản bất kỳ, bấm nút **"Khóa Tài Khoản"** (chuyển `status` từ `active` sang `locked`).
  - Thử mở trình duyệt khác đăng nhập bằng tài khoản vừa bị khóa: Hệ thống từ chối đăng nhập với thông báo *"Tài khoản của bạn đã bị khóa. Vui lòng liên hệ ban quản trị"*.
  - Quay lại màn hình admin, bấm **"Mở Khóa"** (`active`) để phục hồi quyền truy cập.

### Bước 6: Xử lý tin nhắn liên hệ từ khách (`/admin/messages.html`)
- **Thao tác**: Xem hòm thư liên hệ từ biểu mẫu trang chủ. Bấm vào tin nhắn của khách và chọn **"Đánh dấu đã phản hồi"** (`status = 'replied'`).

### Bước 7: Cài đặt hệ thống & Điều chỉnh phí nền tảng (`/admin/settings.html`)
- **Thao tác**: Mở trang cài đặt.
- **Thuyết minh**:
  - Xem tham số `platform_fee_percent` (mặc định 15%).
  - Xem số điện thoại hotline khẩn cấp (`hotline_primary`: 024 2211 6989).
  - Mọi thay đổi tại đây lập tức tác động đến các tính toán chia sẻ doanh thu trong toàn bộ hệ thống mà không cần sửa code hay khởi động lại máy chủ.

### Bước 8: Giám sát an toàn qua Nhật ký kiểm toán (`/admin/logs.html`)
- **Thao tác**: Mở trang **"Nhật Ký Hoạt Động"**.
- **Thuyết minh**:
  - Toàn bộ các thao tác nhạy cảm của người dùng và quản trị viên (đăng nhập, duyệt chuyên gia, khóa user, duyệt bài, đổi cài đặt...) đều được ghi nhận tự động vào bảng `activity_logs`.
  - Mỗi dòng log lưu trữ: ID người thao tác, mã hành động (`action`), chi tiết đối tượng bị tác động (`details`), địa chỉ IP máy khách và mốc thời gian thực hiện chính xác đến từng giây.

---

## 6. Kịch Bản 5: Chứng Minh Chất Lượng Mã Nguồn & An Toàn Bảo Mật (Hội Đồng Kỹ Thuật)

*Mục tiêu: Thuyết phục các thầy cô trong Hội đồng chấm đồ án về tính bài bản, chuyên nghiệp và an toàn thông tin của sản phẩm phần mềm.*

### 6.1. Chạy toàn bộ 11 bộ kiểm thử tự động (Automated Test Suite)
- **Thao tác trên Terminal**:
  ```bash
  npm test
  # hoặc
  npm run test:all
  ```
- **Thuyết minh kết quả**:
  - Hệ thống tự động kích hoạt 11 kịch bản kiểm thử bao phủ toàn bộ API từ Xác thực, Chuyên gia, Đặt lịch, Thanh toán, Đánh giá, Bài viết đến Quản trị.
  - Tổng số ca kiểm thử: **219 ca PASS, 0 FAIL**.
  - **Điểm sáng kỹ thuật**: Kết thúc chuỗi kiểm thử, cơ chế tự động dọn dẹp xác nhận số dòng trong bảng `activity_logs` trước và sau khi chạy hoàn toàn bằng nhau (3 logs ban đầu), đảm bảo dữ liệu chạy thử nghiệm không gây rác cơ sở dữ liệu thật.

### 6.2. Kiểm tra an toàn bảo mật DOM XSS
- **Thao tác trên Terminal**:
  ```bash
  npm run audit:innerhtml
  ```
- **Thuyết minh**: Toàn bộ các vị trí thao tác DOM ở frontend đều được rà soát và xử lý bằng các cơ chế an toàn (`textContent`, `createElement` hoặc hàm khử mã độc `escapeHtml()`), triệt tiêu nguy cơ tấn công Stored XSS và DOM-based XSS.

### 6.3. Phòng chống SQL Injection & Tấn công Brute-force
- **Thuyết minh với Hội đồng**:
  - 100% các truy vấn vào CSDL trong tầng `src/services/` đều sử dụng câu lệnh chuẩn bị sẵn (**Prepared Statements**) thông qua tham số hóa dấu hỏi chấm `?` của thư viện `mysql2`, không bao giờ nối chuỗi SQL trực tiếp.
  - Mật khẩu người dùng được băm qua giải thuật một chiều **Bcrypt** với độ phức tạp cao, không thể giải mã ngược.
  - Biểu mẫu liên hệ được trang bị bộ đệm **Rate Limiter** chống tấn công từ chối dịch vụ (DoS) và thư rác.

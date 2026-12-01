# NRO Sky — Cổng Thông Tin & Cộng Đồng Ngọc Rồng Online

Website cổng game **NRO Sky** xây dựng bằng **HTML/CSS/JavaScript** và **Node.js + Express**, lấy cảm hứng thiết kế tông xanh băng dương & vàng kim từ [nrobang.xyz](https://nrobang.xyz/).

## Tính năng chính

- **Trang chủ**: Banner hero, danh sách Tin tức mới, mục Giới thiệu máy chủ và Banner cộng đồng Zalo.
- **Tin tức & Giới thiệu (`/forum`, `/gioi-thieu`, `/bai-viet/:slug`)**: Lọc theo chuyên mục (`Sự kiện`, `Cập nhật`, `Bảo trì`), tìm kiếm từ khóa, phân trang và bình luận bài viết.
- **Giftcode (`/giftcode`)**: Danh sách Giftcode kèm icon vật phẩm, bấm sao chép nhanh 1 chạm và nhập mã nhận quà trực tiếp theo tài khoản.
- **Bảng xếp hạng (`/bang-xep-hang`)**: BXH `TOP TRI ÂN SỰ KIỆN` và `ĐUA TOP SỨC MẠNH` kèm avatar hành tinh, điểm số, lưới vật phẩm phần thưởng và tìm kiếm nhân vật.
- **Tài khoản (`/dang-nhap`)**: Đăng nhập, đăng ký chọn hành tinh khởi đầu (`Trái Đất`, `Namếc`, `Xayda`), đổi mật khẩu và xem hành trang/giftcode đã nhận (hỗ trợ tài khoản thử `chienbinh` / `123456`).
- **Góp ý (`/users/feedback`)**: Gửi báo lỗi / đề xuất tính năng và theo dõi phản hồi từ Admin.
- **Chơi ngay WebGL (`/choi-ngay`) & Tải game (`/tai-game`, `/iphone`, `/vps`)**: Khung chơi thử mini-game HTML5 Canvas trực tiếp trên trình duyệt, trang tải cho Android/PC/Java/iPhone và thông tin VPS Game.
- **Trợ lý Chatbot góc màn hình**: Hỏi đáp nhanh về Giftcode, cài đặt iPhone, săn đệ tử, boss và lưu lịch sử trong `sessionStorage`.

## Tùy chỉnh tên server & nội dung trong 1 file

Chỉnh sửa file `config/site.config.json` để đổi tên máy chủ, slogan, liên kết Zalo/Discord, thông tin tải game APK/PC/IPA/JAR và lời chào chatbot. Dữ liệu bài viết, giftcode, BXH và FAQ nằm trong thư mục `data/`.

## Cài đặt & Chạy local

Yêu cầu Node.js >= 20:

```bash
npm install
npm start
```

Mở trình duyệt tại `http://localhost:3000`.

Chạy kiểm thử tự động:

```bash
npm test
```

### Đóng gói cho GitHub Pages (`docs/`)

```bash
npm run build:pages
```

Bản tĩnh trong thư mục `docs/` tự động chuyển sang dữ liệu JSON + `localStorage` để chạy mượt toàn bộ giao diện, đăng nhập thử (`chienbinh` / `123456`), Giftcode, BXH, mini-game WebGL và Chatbot ngay trên GitHub Pages.

## Cấu trúc dự án

```text
├── config/site.config.json   # Cấu hình thương hiệu, liên kết tải, chatbot
├── data/                     # Dữ liệu articles, giftcodes, rankings, faq
├── public/
│   ├── index.html            # Giao diện chính
│   ├── Assets/Css/           # style.css, chatbot.css
│   ├── Assets/Js/            # app.js, chatbot.js
│   └── images/               # Logo, banner, avatar & icon vật phẩm SVG
├── src/
│   ├── server.js             # Express server & SPA routing
│   ├── store.js              # Lưu trữ dữ liệu & xác thực HMAC cookie
│   └── routes/api.js         # REST API endpoints
└── tests/api.test.js         # Kiểm thử API & routes với node --test
```

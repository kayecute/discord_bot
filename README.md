# Discord Voice Active Timer

Bot tự động hiển thị thời gian hoạt động (`🟢 Active: ...`) vào **Voice Channel Status** khi có người đầu tiên vào phòng thoại, cập nhật định kỳ mỗi phút và tự xóa khi phòng trống.

## Deploy miễn phí 24/7 (GitHub Private + Render + cron-job.org)

### 1. Đổi Token mới (khuyến nghị)
- Vào Discord Developer Portal -> ứng dụng **Voice Active Timer** -> mục **Bot** -> **Reset Token** -> sao chép token mới.

### 2. Đẩy code lên GitHub (Private)
1. Tạo 1 repository mới trên GitHub, chọn chế độ **Private**.
2. Upload toàn bộ file trong thư mục này (trừ `.env` và `node_modules` — đã có `.gitignore` chặn sẵn).

### 3. Deploy lên Render (không cần thẻ)
1. Đăng nhập [render.com](https://render.com) bằng tài khoản GitHub.
2. Bấm **New +** -> **Web Service** -> chọn repo vừa tạo.
3. Cấu hình:
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
4. Trong mục **Environment Variables**, thêm:
   - Key: `DISCORD_TOKEN` | Value: *(dán Token mới của bạn)*
   - *(Tùy chọn)* `ALLOWED_CHANNEL_IDS`: ID các phòng muốn theo dõi, ngăn cách dấu phẩy (để trống = tất cả).
5. Bấm **Deploy Web Service**. Chờ hiện `[READY] Bot đã đăng nhập` và copy URL dạng `https://ten-service.onrender.com`.

### 4. Giữ bot thức 24/7 với cron-job.org
1. Đăng ký miễn phí tại [cron-job.org](https://cron-job.org).
2. Bấm **Create cronjob**:
   - **URL:** `https://ten-service.onrender.com/health`
   - **Execution schedule:** Every `10` minutes.
3. Lưu lại. Khi Render đã chạy ổn định, tắt bot chạy trên máy cá nhân để tránh chạy trùng 2 nơi.

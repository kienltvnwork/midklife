# MidKLife

Nhật ký phát triển bản thân: check-in sáng và tối, điểm cộng, điểm trừ, giờ lãng phí, bài học và ảnh mỗi ngày.

- Web: https://kienltvnwork.github.io/midklife/
- Google Sheet (dữ liệu, riêng tư): https://docs.google.com/spreadsheets/d/192CSR8Y4RGbEDJ7DG9nHYOmYxCZ2MuNofTs4qEB0e5I/edit
- Apps Script (máy chủ): https://script.google.com/d/1kNEsGwCKQLUa6HA_FoqaciI8_KuMyn0eF6niR1BIEXDQL-4-SksERXqE/edit
- Ảnh: thư mục "MidKLife - Ảnh" trong Google Drive, chia theo tháng

## Cài đặt lần đầu
1. Mở Apps Script ở link trên, chọn hàm **setup**, bấm **Chạy** và cấp quyền.
2. Mở web, đặt **mã PIN 6 số**.
3. iPhone: Safari → Chia sẻ → **Thêm vào MH chính**. Android: Chrome → ⋮ → **Thêm vào màn hình chính**.

## Cách hoạt động
- Mọi thứ lưu trên máy trước, có mạng thì tự gửi lên Sheet và Drive.
- Điền bù và sửa được trong 2 ngày gần nhất. Trước 3 giờ sáng vẫn tính là ngày hôm trước.
- Rời app quá 5 phút thì phải nhập lại PIN. Sai 5 lần khóa 15 phút.
- Quên PIN: trong Apps Script → Cài đặt dự án → Thuộc tính tập lệnh, xóa `PIN_HASH`, rồi chạy lại `setup` và đặt PIN mới. Dữ liệu không mất.
- Không đổi tên tab hay thứ tự cột trong Sheet; cột mới luôn thêm ở cuối.

## Chạy thử và cập nhật
```bash
node dev/test.js      # kiểm tra máy chủ
node dev/server.js    # http://localhost:5180, dùng Google giả lập, không đụng dữ liệu thật
```
Sửa giao diện: tăng số `VERSION` trong `sw.js` rồi push lên `main`.
Sửa máy chủ (giữ nguyên URL):
```bash
clasp push -f
clasp update-deployment AKfycbzPKc0BvtNFtRxtCP__hTovtdazbaDnbcQAz-DF3Mq2rLz0UQNSzX0kG8V5JYhRLnYArg
```

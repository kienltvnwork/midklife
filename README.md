# MidKLife

Nhật ký phát triển bản thân: sáng, tối hoặc bất cứ lúc nào, cứ nói hoặc gõ thoải mái. AI gợi ý 3 bản gạch đầu dòng (việc chính, điểm cộng, điểm trừ, bài học, việc phụ), chọn một bản để lưu, cuối tuần lướt lại thật nhanh.

- Web: https://kienltvnwork.github.io/midklife/
- Google Sheet (dữ liệu, riêng tư): https://docs.google.com/spreadsheets/d/192CSR8Y4RGbEDJ7DG9nHYOmYxCZ2MuNofTs4qEB0e5I/edit
- Apps Script (máy chủ): https://script.google.com/d/1kNEsGwCKQLUa6HA_FoqaciI8_KuMyn0eF6niR1BIEXDQL-4-SksERXqE/edit
- Ảnh: thư mục "MidKLife - Ảnh" trong Google Drive, chia theo tháng

## Cài đặt lần đầu
1. Mở Apps Script ở link trên, chọn hàm **setup**, bấm **Chạy** và cấp quyền.
2. Mở web, đặt **mã PIN 6 số**.
3. iPhone: Safari → Chia sẻ → **Thêm vào MH chính**. Android: Chrome → ⋮ → **Thêm vào màn hình chính**.

## Bật AI (Claude Haiku 5.5)
1. Tạo API key ở https://platform.claude.com (cần nạp tiền trước, tối thiểu 5 USD).
2. Apps Script → Cài đặt dự án → Thuộc tính tập lệnh → thêm `ANTHROPIC_API_KEY`. Không để key ở nơi nào khác.
3. Chạy lại hàm **setup** một lần để cấp quyền "kết nối dịch vụ bên ngoài".

Giá 0,10 USD / 1 triệu token vào và 0,50 USD / 1 triệu token ra (xem ngày 29/12/2026). Tối đa 60 lần gọi mỗi ngày, sửa ở `AI_PER_DAY` trong `backend/Code.js`. Chỉ khi bấm nút AI thì bài viết, kèm việc dự định và timeline đã lưu, mới được gửi tới Anthropic.

## Cách hoạt động
- Nói một lượt ở nút +, chấm điểm ngày cũng ở đó: AI tách ra timeline, điểm cộng, điểm trừ, bài học, việc dự định kèm ngày, và việc cũ đã làm xong. Xem lại rồi mới lưu. Mốc giờ nằm ở tab **Timeline**.
- Màu nút: **cam** là gọi AI, **vàng** là lưu, viền mờ là các thao tác khác.
- Nút **Kể theo giờ** ở trang Hôm nay mở bảng riêng của timeline: gõ tay từng mốc, hoặc kể một lượt cho AI điền. Phần kể ở đây chỉ dùng để lấy mốc giờ, không ghi vào nhật ký hay kế hoạch.
- Mục **Nhìn lại** ở trang Hôm nay gộp cả ngày theo 5 nhóm. Chạm một nhóm để xem ý nào ghi lúc mấy giờ, kể hay tự gõ, rồi sửa, xóa, thêm tại chỗ. Lời kể gốc nằm ở **Xem … lần ghi**.
- Kế hoạch: việc dự định cho hôm nay hoặc ngày sau. Tích xong thì việc tự hiện ở Việc chính của ngày đó. Lưu ở tab **Kế hoạch**.
- Hàng đợi: việc chưa biết ngày nào làm. Ghi ở nút **Hàng đợi**, hoặc chọn **Hàng đợi** thay cho ngày. Khi thêm việc cho một ngày thì chọn lại từ danh sách này. Trong Sheet, các việc này có trạng thái `Chờ`, cột Ngày là ngày ghi ra.
- Thẻ Habit và ăn uống đọc Sheet của MidKHabit và MidKStrong (60 ngày gần nhất), chỉ xem, không ghi. "Ăn đủ" là đạm từ 90% mục tiêu và calo lệch không quá 10%.
- Ô viết có nút cho 5 nhóm để tự gõ từng ý, không cần AI. Dùng cả hai thì ý tự gõ được giữ nguyên trong mọi bản AI đưa ra.
- Khung đầu trang Hôm nay là ảnh của ngày đang xem, vuốt trái phải, nút + để thêm. Chưa có ảnh thì khung hiện bài học hôm trước và lời nhắc chụp. Chạm ảnh để xem to.
- Khi xem to, kéo quá ảnh đầu (bên trái) thì sang ngày hôm trước, kéo quá ảnh cuối thì sang ngày kế tiếp.
- Ảnh: app đọc giờ chụp và tọa độ có sẵn trong ảnh, máy chủ đổi tọa độ thành tên địa điểm bằng dịch vụ Maps của Google. Cả hai đều sửa được; ảnh không có sẵn thì lấy giờ của file.
- Tab Nhật ký có 5 dạng xem: danh sách theo ngày, bảng theo cột, gom theo nhóm, lịch tháng và timeline. App nhớ dạng xem chọn lần cuối.
- Bản rút gọn và bản gốc nằm ở tab **Nhật ký** trong Sheet. Tab **Ghi chép** là dữ liệu kiểu cũ, app vẫn hiện nhưng không ghi thêm.
- Mọi thứ lưu trên máy trước, có mạng thì tự gửi lên Sheet và Drive.
- Mọi ngày cũ đều viết thêm, sửa, xóa được; ngày xa thì mở từ dạng Lịch. Bài kiểu cũ (tab Ghi chép) khi sửa sẽ chuyển thành bài ở tab Nhật ký. Trước 3 giờ sáng vẫn tính là ngày hôm trước.
- Rời app quá 5 phút thì phải nhập lại PIN. Sai 5 lần khóa 15 phút.
- Quên PIN: trong Apps Script → Cài đặt dự án → Thuộc tính tập lệnh, xóa `PIN_HASH`, rồi chạy lại `setup` và đặt PIN mới. Dữ liệu không mất.
- Không đổi tên tab hay thứ tự cột trong Sheet; cột mới luôn thêm ở cuối.

## Chạy thử và cập nhật
```bash
node dev/test.js      # kiểm tra máy chủ
node dev/server.js    # http://localhost:5180, dùng Google giả lập, không đụng dữ liệu thật
node dev/server.js --demo        # có sẵn dữ liệu mẫu
node dev/server.js --demo --ai   # gọi Haiku thật, hỏi API key khi chạy
```
Sửa giao diện: tăng số `VERSION` trong `sw.js` rồi push lên `main`.
Sửa máy chủ (giữ nguyên URL). Bản mới có thêm quyền thì sau `clasp push` phải chạy `setup` để cấp quyền rồi mới `update-deployment`, và luôn cập nhật máy chủ trước giao diện:
```bash
clasp push -f
clasp update-deployment AKfycbzPKc0BvtNFtRxtCP__hTovtdazbaDnbcQAz-DF3Mq2rLz0UQNSzX0kG8V5JYhRLnYArg
```

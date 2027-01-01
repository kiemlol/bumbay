# Thị trấn Vịnh Bông · Quảng trường La Bàn

[Bản thử trên VM riêng](https://bumpmap.style.dev/) · Nhánh `feature/v10-compass-bay` tách từ `feature/v10-freestyle-server` tại `50dc206`. Mã mời và SQLite của bản thử nằm riêng trên máy thử.

![Quảng trường La Bàn và đảo hải đăng trong game](vinh-la-ban.jpg)

## Tham quan

- Chọn **Bản đồ → Toàn cảnh** để xem cả thị trấn. Chạm **Trở về mặt đất** để tiếp tục. Trên bản đồ, chạm đường đi hoặc chọn một trong chín nhà game để tự chạy tới.
- Đi theo trục giữa về phía bắc để tới sân khấu, khách sạn, tháp đồng hồ, hai bãi cát và cầu ra Đảo Dã Ngoại. Từ hải đăng có thể ngắm toàn vịnh.
- Hai cầu vòm ngang đưa người chơi từ hoa gió sang vòng quay ở phía tây và khu mua sắm ở phía đông. Lầu Ngọc Trai ở góc đông bắc có ghế ngồi dưới mái vòm. Casino và gara vẫn ở phố phía đông.
- Đi về phía nam qua đài cá voi và cổng Vịnh Bông để đến Phố Hội. Khoảng mở giữa hai dãy nhà giữ lối đi ra bờ biển.
- Hồ sơ mới bắt đầu ở chế độ **Trời ấm**. Có thể đổi mùa và thời điểm trong Cài đặt. Lựa chọn đã lưu vẫn có hiệu lực.

## Dựng và kiểm tra

Dùng Node 24 và `npm ci`. Lưới đã đóng gói nằm ở `public/marina.bin`. Khi sửa mẫu, dùng Blender 4.3 với `npm run models:marina` để dựng lại tệp này và `models/La-Ban.blend` từ `models/town/marina.py`. Đổi phiên bản tệp ở cả `src/scene-data.js` và `portable.mjs` khi phát hành lưới mới.

- `src/coast.js` mô tả bờ, vịnh và đảo. `src/quays.js` tạo các đoạn lan can. `src/town.js` dùng chung vị trí, va chạm và hệ tọa độ dọc, ngang của cầu cho điều khiển, Rapier, điểm chạm và hoạt động dưới nước.
- `src/mosaic.js` vẽ mặt đường và hoa gió trên cùng nền với bản đồ. Khi sửa đường bờ, cập nhật `src/menu/shore.png` bằng `coastMask()` từ `src/chart.js`. Khi sửa quảng trường, kiểm tra lại 40 điểm vào trong `server/live.js`.
- `npm test` kiểm tra đường đi, cửa, chuyển cảnh, xe, câu cá, ghế ngồi, mô hình và các phiên online. `node tools/check-water.mjs` kiểm tra đường bơi về bờ trên lưới 3 m.
- `npm run offline` tạo tệp HTML độc lập. `npm run build:vm` tạo gói online trong `dist/vm`. Chạy lệnh dựng bản offline trước vì Vite làm mới thư mục đầu ra.
- Bản online dùng năm tệp riêng trong `client/radio`. Có thể tạo chúng bằng `bash tools/prepare-radio.sh /đường/dẫn/AudioGame` với bộ âm thanh của chủ dự án trước khi dựng bản VM. Giữ các tệp này bên ngoài Git. Kiểm tra mã mời, tải lưới, phát âm thanh theo đoạn và kết nối WebSocket trên máy thử.

## Vận hành riêng

Chỉ dùng miền thử và máy thử ghi trong biên bản bàn giao. Khi cập nhật tiếp, giữ bản trước, sao lưu SQLite bằng cơ chế backup của SQLite và giữ lại cấu hình riêng của dịch vụ. Trình cài `deploy/install.sh` kiểm tra tổng SHA-256 và sức khỏe dịch vụ. Khi cần quay lại bản trước, khôi phục liên kết `/opt/bump-bay/current` trỏ tới thư mục phát hành cũ trên cùng máy thử và khởi động lại dịch vụ. Với lần cài đầu, có thể dừng riêng dịch vụ thử. Không có migration tài khoản hay thay đổi bảng dữ liệu ở bản đồ này.

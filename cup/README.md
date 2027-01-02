# Đua xe Vịnh Bông

Tích hợp từ [kiemlol/Duaxe](https://github.com/kiemlol/Duaxe), commit
`1c6cad62a13a1ffbb15826cf3007162063b6fe05`.

Dùng nguyên bốn đường đua, địa hình, chướng ngại, vật phẩm, drift, tăng tốc,
nhảy, xem lại và trao giải của dự án được chủ game cung cấp. Một người chơi
đua cùng năm đối thủ máy theo lối chơi của nguồn gốc. Chưa có phòng đua
đồng bộ nhiều người thật.

Người lái dùng nhân vật, khớp xương và trang phục Bump Bay. Xe lấy từ gara
Bump Bay. Người chơi chọn trong các xe mình sở hữu, đối thủ dùng các xe có
sẵn của Bump Bay. Các rig người lái và thú cưỡi của Duaxe đã được loại khỏi
gói mô hình.

## Dữ liệu có thể chỉnh sửa

Các tệp JavaScript trong thư mục này giữ logic và cách dựng đường đua gốc.
Mô hình tĩnh nằm trong `packed/cup.bin`, gồm ba GLB nối tiếp rồi gzip.
Kho mã nguồn Duaxe ở commit trên giữ nguồn mô hình ban đầu.

Tạo lại gói đường đua sau khi lấy nguồn Duaxe về máy bằng lệnh

```sh
node tools/cup-pack.mjs /path/to/Duaxe/packed/cup.bin
```

Công cụ chỉ bỏ các rig người lái, thú cưỡi, animation và buffer không còn
sử dụng trong GLB đầu tiên. Hai GLB còn lại giữ nguyên byte gốc. Thông tin
kiểm tra tính toàn vẹn nằm trong `packed/info.json`.

## Tích hợp

`src/racing.js` mở tài liệu đua cùng nguồn trong dialog. Tài liệu có renderer
và điều khiển riêng, dùng chung Three với trang chính để đọc các mesh gara.
`src/riders.js` giữ đúng điểm tiếp xúc tay lái, chân và ghế của xe. Đóng đua
sẽ hủy renderer phụ, âm thanh phụ và đưa nhân vật về cổng đua.

`tools/cup-build.mjs` đóng gói tài liệu, font và đường dẫn có hash cho bản VM.
Bản offline nhúng cả dữ liệu đường đua vào tài liệu. Chạy `npm test`,
`npm run build:vm` và `npm run offline` để kiểm tra và tạo bản phát hành.

Giấy phép các thư viện và font được giữ trong `licenses/`.

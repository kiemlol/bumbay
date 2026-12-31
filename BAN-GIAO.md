# Bump Bay · Bàn giao Casino

**Đã lưu trên GitHub, chưa triển khai lên VM.** Nhánh `feature/v10-freestyle-server` đã có mã game tại commit `ea53affe1bf6d7394e352e2b87de0b4d332ddbd7` và hồ sơ này. Bản online tại thời điểm bàn giao vẫn chạy `1c56f19`. Giữ nguyên `main` và mẫu bài người dùng đã duyệt.

## 1. Tiếp tục trong Codex

Mở nhánh này của `kiemlol/bumbay`, đọc [AGENTS.md](AGENTS.md) và [luật Casino](docs/v10/CAFE.md). Không cần lấy ZIP hay áp dụng bản vá. Máy cũ dùng `/workspace/bumbay-vm`. Máy mới dùng Node.js 24, chạy `npm ci` rồi `npm test`.

[Ảnh đã duyệt và ảnh kiểm thử](docs/v10/casino-ea53aff/Anh/) · [Nhật ký và kịch bản thử nhiều phiên](docs/v10/casino-ea53aff/Kiem-thu/)

![11 lá Mèo nổ](docs/v10/casino-ea53aff/Anh/Bo-bai.jpg)

## 2. Những việc đã làm và quyết định của người dùng

- Đã xem 3 video được chia sẻ trong thư mục Drive của người dùng. Tại máy cũ, `/workspace/scratch/casino-ref/` còn các tệp gốc `a.mov`, `b.mov`, `c.mov` và các bản xem lại. Tệp a có diễn biến Mèo nổ, b có cảnh cắt dây ở khoảng 2 phút 44 giây, c có tư thế bị loại ở khoảng 1 phút 38 giây và luật hai trò ở cuối. Video gốc nằm ngoài GitHub.
- **Mèo nổ** có 11 loại lá và mặt lưng riêng. Người dùng duyệt 6 hình ở `Anh/Meo-no-1.png`, sau đó đã làm thêm 5 lá và lưng ở `Anh/Meo-no-2.png`. Ảnh thật dùng khi chạy nằm trong `public/cats-first.webp` và `public/cats-second.webp`. Giữ biểu tượng nhỏ không chữ ở góc trái, hình mèo lớn giữa lá, tên tiếng Việt phía dưới. Không thêm mô tả ngắn lên lá. Cho phép xòe chồng, tay giữ thấp ở mép, chạm để nhấc một lá lên trước các lá khác. Bảy lá mỗi trang. Dùng cùng hình ở tay, trên bàn, trong hướng dẫn, khi xem riêng và khi gỡ bom. Xem `Anh/Bo-bai.jpg`, `test-cats.jpg`, `test-catselect.jpg` và `test-fuse.jpg`.
- Đã tích hợp lượt chỉ định, đổi chiều, đổi tay, yêu cầu đưa bài, xem trước, tiên tri, bốc đáy, xáo, qua, Mèo nổ và Gỡ. Có hiệu ứng riêng khi dùng lá. Không lộ bài riêng cho người khác. Bàn cho 2–6 người theo giới hạn Casino. Mốc gỡ 3,6 giây là lựa chọn triển khai. Tính hạng bằng xu ảo.
- **Ăn gian nói dối** có 20 lá, 5 lá mỗi người, úp 1–3, lật khi nghi ngờ. Mỗi người có 3 dây, một dây nổ bí mật. Máy chủ tự chọn ngẫu nhiên trong số dây chưa cắt. Xác suất nổ khi còn 3, 2, 1 dây lần lượt là 1/3, 1/2, 1. Không có nút chọn dây hoặc bom án ngữ trước bài. Chỉ người bị phạt hạ bài, cầm kìm và bó bom. Có hiệu ứng đèn, kìm, khói, ngả người ra ghế và chuyển sang xem bàn. Xem `Anh/test-other.jpg`, `test-cut.jpg`, `test-death2.jpg`.
- Các tệp chính trong `src/cafe/` gồm `cards.js`, `survival.js`, `room.js` cho luật và quyền xem, `cat-art.js`, `print.js`, `deal.js` cho bài, `props.js`, `seated.js`, `scene.js` cho đạo cụ và tư thế, `theatre.*`, `lounge.*` cho hiệu ứng và điều khiển. `src/view.js` và `portable.mjs` nạp bộ bài vào cả bản trực tuyến và ngoại tuyến. Có xử lý chuyển tiếp bàn cũ đang chờ đặt bom hoặc chọn trong 5 dây.

## 3. Kết quả tại điểm dừng

| Hạng mục | Trạng thái |
|---|---|
| Mã nguồn | Đã commit và kiểm tra `git diff --check`. Đã đưa lên nhánh tính năng. |
| Kiểm thử tự động | `npm test` đạt 267/267, không bỏ qua. Trong đó có 37 kiểm thử Casino. |
| Kiểm tra hình | Chromium với WebGL phần mềm, dọc và ngang, hai tầng Casino. Ảnh dùng nhiều trạng thái ván được đặt sẵn trong trình thử để thấy đúng từng pha. Chưa thử trên iPhone thật. |
| Đóng gói | `npm run offline` và `npm run build:vm` thành công. Có cảnh báo kích thước JS từ Vite. Bản VM nằm ở `/workspace/bumbay-vm/dist/vm`. |
| Nhiều phiên | Máy chủ đóng gói chạy cục bộ với SQLite trong bộ nhớ và 7 phiên. Đã kiểm tra bàn 4 người lật bài và cắt tự động, bàn 6 người chơi tới kết quả với 40 lượt bốc, 6 lần xem, 7 lần gỡ. Không dùng dữ liệu thật. |
| Bản HTML | `/workspace/BumpBay-Casino-V2/BumpBay-Casino.html` đã mở đến thị trấn. Dừng thử lúc nhân vật đang tự đi đến Casino theo yêu cầu tạm dừng. Chưa xác nhận trọn ván trong tệp HTML. |
| Hệ thống đang chạy | Tên miền và VM đã khớp. Dịch vụ trước cập nhật hoạt động, 0 kết nối ở lần kiểm tra. Dữ liệu thật, nhạc riêng và cấu hình còn tại VM. Chưa cài bản mới, chưa chuyển đường dẫn đang chạy hoặc khởi động lại dịch vụ. |

## 4. Gói chờ trên máy chủ

Tên miền `bump-bay-vn.style.dev`, cổng 3210, dịch vụ `bump-bay`. Phiên Freestyle tạm đã đăng xuất. Xác nhận lại máy đích qua tên miền trước khi triển khai. Giữ nguyên cấu hình, SQLite, nhạc và đường dẫn dự phòng `/opt/bump-bay/releases/bay-1c56f19`. Thư mục Kiem-thu tại [đây](docs/v10/casino-ea53aff/Kiem-thu/) có bảng kiểm tra bản dựng.

- Tệp chờ `/home/ubuntu/bay-ea53aff-code.tar.gz` đã tải xong, kiểm tra SHA-256 thành công. Bản trên máy làm việc tại `/workspace/scratch/casino-ref/bay-ea53aff-code.tar.gz`. SHA-256 là `a5ba42007128b08b848224320b931533ba107f92cbf733696d436eeaa038a099`.
- **Gói chờ thiếu `client/radio` có chủ đích. Không cài trực tiếp gói này.** Nhạc riêng trên VM đã được so khớp với máy làm việc. Danh sách đầy đủ từng tệp của bản VM gồm cả nhạc nằm ở `Kiem-thu/build-vm.sha256`. SHA-256 của danh sách là `3a74cbd91fbdf823b3c9fb6eae6996e41ab4a8243dfafc3932668d7550f2259b`.

## 5. Chưa làm và các bước tiếp theo

1. Chờ người dùng yêu cầu tiếp tục. Thử đường đi từ Khám phá đến Casino và chơi hết ván ngoại tuyến. Thử iPhone thật nếu có. Nếu dựng lại, dùng `npm run offline`, lưu riêng `dist/BumpBay.html` rồi `npm run build:vm`. Thử máy chủ cục bộ bằng `node docs/v10/casino-ea53aff/Kiem-thu/verify-vm.mjs`.
2. Kiểm tra lại VM, tên miền, phiên bản hiện tại và số kết nối. Với đúng bản ea53aff, kiểm tra SHA-256 gói chờ rồi giải nén vào thư mục tạm mới. Chép nguyên thư mục `/opt/bump-bay/current/client/radio` vào `client/radio` trong bản dựng. Đối chiếu từng tệp bằng `sha256sum -c` với bảng [build-vm.sha256](docs/v10/casino-ea53aff/Kiem-thu/build-vm.sha256) từ gốc bản dựng. Nếu thay đổi mã, tạo lại gói và bảng kiểm tra.
3. Đóng gói đầy đủ ở `/home/ubuntu/bay-ea53aff.tar.gz`, tính lại SHA-256. Dùng [deploy/install.sh](deploy/install.sh) với tên miền, tên phát hành và SHA-256 của gói đầy đủ. Giữ nguyên dữ liệu và nhạc riêng, không đưa lên GitHub.
4. Kiểm tra dịch vụ, `/healthz`, bản JS `/assets/main-Zl7S10WP.js`, hình bài, nhạc, cả hai tầng. Giữ bản cũ để quay lại nếu cần. Báo kết quả cho người dùng.

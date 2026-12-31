# BumpAnti · Bàn giao nhánh thử nghiệm

Tiếp tục trên `experiment/v10-movement-guard`. Đọc [câu cá online và phương án giữ Sổ cá cũ](docs/v10/FISHING.md), [quyền sở hữu, menu thử và khôi phục](docs/v10/OWNERSHIP.md) cùng [kiểm tra di chuyển](docs/v10/MOVEMENT.md). Chỉ dùng VM BumpAnti và dịch vụ `bumpanti.service`. Phần bên dưới là lịch sử Casino của bản gốc, không dùng các lệnh triển khai bản chính cho nhánh thử nghiệm này.

# Bump Bay · Bàn giao Casino

**Đã triển khai Casino lên [Bump Bay Online](https://bump-bay-vn.style.dev/).** Bản máy chủ `bay-ea53aff` dùng mã game tại `ea53affe1bf6d7394e352e2b87de0b4d332ddbd7`. Tiếp tục trên `feature/v10-freestyle-server`. Giữ nguyên `main` và mẫu bài người dùng đã duyệt.

## 1. Tiếp tục trong Codex

Mở nhánh này của `kiemlol/bumbay`, đọc [AGENTS.md](AGENTS.md) và [luật Casino](docs/v10/CAFE.md). Dùng Node.js 24 và chạy `npm ci` rồi `npm test`. Xem mục 5 để kiểm tra bản ngoại tuyến và máy chủ đóng gói.

[Ảnh đã duyệt và ảnh kiểm thử](docs/v10/casino-ea53aff/Anh/) · [Nhật ký và kịch bản thử nhiều phiên](docs/v10/casino-ea53aff/Kiem-thu/)

![11 lá Mèo nổ](docs/v10/casino-ea53aff/Anh/Bo-bai.jpg)

## 2. Những việc đã làm và quyết định của người dùng

- Đã xem 3 video được chia sẻ trong thư mục Drive của người dùng. Tại máy cũ, `/workspace/scratch/casino-ref/` còn các tệp gốc `a.mov`, `b.mov`, `c.mov` và các bản xem lại. Tệp a có diễn biến Mèo nổ, b có cảnh cắt dây ở khoảng 2 phút 44 giây, c có tư thế bị loại ở khoảng 1 phút 38 giây và luật hai trò ở cuối. Video gốc nằm ngoài GitHub.
- **Mèo nổ** có 11 loại lá và mặt lưng riêng. Người dùng duyệt 6 hình ở `Anh/Meo-no-1.png`, sau đó đã làm thêm 5 lá và lưng ở `Anh/Meo-no-2.png`. Ảnh thật dùng khi chạy nằm trong `public/cats-first.webp` và `public/cats-second.webp`. Giữ biểu tượng nhỏ không chữ ở góc trái, hình mèo lớn giữa lá, tên tiếng Việt phía dưới. Không thêm mô tả ngắn lên lá. Cho phép xòe chồng, tay giữ thấp ở mép, chạm để nhấc một lá lên trước các lá khác. Bảy lá mỗi trang. Dùng cùng hình ở tay, trên bàn, trong hướng dẫn, khi xem riêng và khi gỡ bom. Xem `Anh/Bo-bai.jpg`, `test-cats.jpg`, `test-catselect.jpg` và `test-fuse.jpg`.
- Đã tích hợp lượt chỉ định, đổi chiều, đổi tay, yêu cầu đưa bài, xem trước, tiên tri, bốc đáy, xáo, qua, Mèo nổ và Gỡ. Có hiệu ứng riêng khi dùng lá. Không lộ bài riêng cho người khác. Bàn cho 2–6 người theo giới hạn Casino. Mốc gỡ 3,6 giây là lựa chọn triển khai. Tính hạng bằng xu ảo.
- **Ăn gian nói dối** có 20 lá, 5 lá mỗi người, úp 1–3, lật khi nghi ngờ. Mỗi người có 3 dây, một dây nổ bí mật. Máy chủ tự chọn ngẫu nhiên trong số dây chưa cắt. Xác suất nổ khi còn 3, 2, 1 dây lần lượt là 1/3, 1/2, 1. Không có nút chọn dây hoặc bom án ngữ trước bài. Chỉ người bị phạt hạ bài, cầm kìm và bó bom. Có hiệu ứng đèn, kìm, khói, ngả người ra ghế và chuyển sang xem bàn. Xem `Anh/test-other.jpg`, `test-cut.jpg`, `test-death2.jpg`.
- Các tệp chính trong `src/cafe/` gồm `cards.js`, `survival.js`, `room.js` cho luật và quyền xem, `cat-art.js`, `print.js`, `deal.js` cho bài, `props.js`, `seated.js`, `scene.js` cho đạo cụ và tư thế, `theatre.*`, `lounge.*` cho hiệu ứng và điều khiển. `src/view.js` và `portable.mjs` nạp bộ bài vào cả bản trực tuyến và ngoại tuyến. Có xử lý chuyển tiếp bàn cũ đang chờ đặt bom hoặc chọn trong 5 dây.

## 3. Kết quả kiểm tra

| Hạng mục | Trạng thái |
|---|---|
| Mã nguồn | Đã commit và kiểm tra `git diff --check`. Đã đưa lên nhánh tính năng. |
| Kiểm thử tự động | `npm test` đạt 267/267, không bỏ qua. Trong đó có 37 kiểm thử Casino. |
| Kiểm tra hình | Chromium với WebGL phần mềm, dọc và ngang, hai tầng Casino. Ảnh dùng nhiều trạng thái ván được đặt sẵn trong trình thử để thấy đúng từng pha. Chưa thử trên iPhone thật. |
| Đóng gói | `npm run offline` và `npm run build:vm` thành công. Vite vẫn cảnh báo kích thước JS. Bản dựng VM mới khớp 93 tệp của hồ sơ. Kiểm tra đủ 98 tệp sau khi chép 5 tệp nhạc và dữ liệu âm lượng riêng tại VM. |
| Nhiều phiên | Máy chủ đóng gói chạy cục bộ với SQLite trong bộ nhớ và 7 phiên. Đã kiểm tra bàn 4 người lật bài, cắt tự động, từ chối thao tác cắt lại và bàn 6 người Mèo nổ chơi tới khi còn một người. Bài riêng, thông tin xem trước và dây nổ được giữ kín. |
| Bản HTML | Đã thử khi ngắt mạng với Chromium cảm ứng dọc. Từ **Khám phá → Casino Vịnh Bông**, nhân vật tự đi vào sảnh. Chọn bàn 7, đặt 5 xu, thêm máy, kiểm tra gỡ bom, chuyển trang, [kết quả Mèo nổ](docs/v10/casino-ea53aff/Anh/offline-meo-no.jpg) và nút Ván mới. |
| Tầng VIP | Đã rời bàn 7, đi thang máy lên tầng 2 và chuyển sang màn hình ngang 844 × 390. Bàn 3 đã chơi hết ván Ăn gian nói dối với máy. Đã thử chọn lá, úp, nghi ngờ, cắt dây tự động và [tính xu cuối ván](docs/v10/casino-ea53aff/Anh/offline-vip.jpg). |
| Hệ thống đang chạy | Dịch vụ `bump-bay` hoạt động. Đã xác nhận `/healthz`, mã JS, ảnh hai bộ bài, nội thất, phản hồi phát nhạc theo đoạn và 8 bàn ở mỗi tầng qua tên miền thật. Phiên thử đã rời cả hai tầng. |

## 4. Bản đang chạy trên máy chủ

- Tên miền `bump-bay-vn.style.dev`, cổng 3210, dịch vụ `bump-bay`. Máy chủ trống khi triển khai. Đã sao lưu SQLite và kiểm tra bản sao bằng `PRAGMA quick_check` trước khi chạy [deploy/install.sh](deploy/install.sh).
- Thư mục hiện tại là `/opt/bump-bay/releases/bay-ea53aff`. Giữ `/opt/bump-bay/releases/bay-1c56f19` để phục hồi nếu cần. Không cài lại bản này khi tiếp nhận công việc.
- Gói mã ban đầu có SHA-256 `a5ba42007128b08b848224320b931533ba107f92cbf733696d436eeaa038a099` và thiếu `client/radio` có chủ đích. Thư mục này được sao chép nguyên vẹn tại VM. Luôn giữ nhạc, cấu hình, cơ sở dữ liệu và các bản sao lưu ngoài GitHub.
- SHA-256 của gói đầy đủ đã cài là `6ed697323a9c3f407b1b9e0469ad7433e2832bbbaec6ec62f092fe50cd3764a2`. [Danh sách 98 tệp](docs/v10/casino-ea53aff/Kiem-thu/build-vm.sha256) có SHA-256 `3a74cbd91fbdf823b3c9fb6eae6996e41ab4a8243dfafc3932668d7550f2259b`. Tệp chính `/assets/main-Zl7S10WP.js` khớp từng byte với bản đã duyệt.

## 5. Kiểm tra lại khi phát triển tiếp

Bản HTML dùng `main.js` trực tiếp ở chế độ dựng `offline`. Cách này tránh lỗi đọc mô-đun quá sớm khi Vite gộp mã vào một tệp trong lúc WebGL đang khởi tạo. Bản VM vẫn nạp riêng mô-đun khởi động và game.

Chạy từ gốc repo với Python Playwright và Chromium cho bước thử giao diện. Lưu riêng `dist/BumpBay.html` trước khi chạy các lệnh dựng khác.

```sh
npm run offline
python3 docs/v10/casino-ea53aff/Kiem-thu/verify-offline.py
npm run build:vm
node docs/v10/casino-ea53aff/Kiem-thu/verify-vm.mjs
```

Bài thử trình duyệt nạp nội dung HTML vào Chromium khi ngắt mạng, không can thiệp vào bài hay đồng hồ. Kịch bản tự động đi hết một ván Mèo nổ. Ván VIP được kiểm tra riêng.

Còn cần xác nhận trên iPhone thật. Ở màn hình ngang cao 390 px, mép dưới nút **Mở bàn** của Ăn gian nói dối nằm sát đáy vùng cuộn. Đã mở được bàn sau khi cuộn nút vào trọn khung.

Khi thay đổi bản VM, tạo gói và danh sách SHA-256 mới rồi kiểm tra lại tên miền, phiên bản, số kết nối, bản sao dữ liệu và nhạc riêng trước khi chuyển bản phát hành.

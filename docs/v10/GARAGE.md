# Gara Vịnh Bông

## Đi xem xe

Gara nằm cạnh Casino. Chọn **Khám phá → Gara ô tô** hoặc **Điện thoại → Nhà xe → Đến gara** để tự đi tới cửa. Nếu đang ở trước cửa, chọn **Vào gara**. Khi cửa mở, màn hình chờ báo tiến độ tải phòng, lắp bệ và bật đèn.

![Bảy bệ trưng bày nhìn từ lối vào](garage/gallery-wide.png)

Đi bằng cần ảo hoặc WASD. Kéo ngang để nhìn quanh, kéo dọc để nâng hoặc hạ góc máy. Chạm xuống sàn để đi tới đó. Chạm vào xe để đi vòng qua các bệ tới chỗ xem. Khi đã đứng gần, bạn cũng có thể bấm biểu tượng cạnh xe hoặc nhấn **E**. Trong lúc xem, kéo để xoay xe và ngắm từ trên cao. Bấm **×** để trở lại lối đi.

Khi đi lại trong gara hay casino, bạn vẫn dùng được **Chọn thú**, **Túi đồ**, **Điện thoại**, **Bản đồ**, **Khám phá**, **Cách chơi**, nút đấm, nhảy và nhảy múa. Thanh này tạm ẩn khi xem xe, ngồi chơi hoặc xem một bàn bài. Nếu chọn một điểm ngoài phòng, nhân vật đi ra cửa trước khi đi đến đích mới.

## Mua và nhận xe

Chọn màu, bấm **Mua xe** rồi kiểm tra số dư trước khi bấm **Xác nhận**. Máy chủ lưu xe theo tài khoản. Thao tác gửi lại cùng giao dịch không trừ xu lần hai. Chọn **Lái ra phố** để nhận xe trước cửa, hoặc mở **Túi đồ → Xe** hay **Điện thoại → Nhà xe** để gọi lại sau. Xe máy cho phép chọn thêm một bạn thú trong đội hình khi gọi từ kho.

| Xe | Đặc điểm | Giá thử nghiệm |
| --- | --- | --- |
| Sóng Xanh | Mui trần xanh ngọc, sọc kem | 7.900 xu |
| Safari Nắng | Địa hình cam, khung bảo vệ và bánh dự phòng | 11.900 xu |
| Satria Hải Lam | Phiên bản sơn xanh của Satria F150 | 90 xu |
| Lime R San Hô | Phiên bản sơn san hô của Lime R | 110 xu |
| Obsidian Manta | Xe đua một chỗ | Có sẵn |
| SH 150i, Dream II, Satria F150, Lime R | Xe máy hai chỗ | Có sẵn |

Mỗi tài khoản có **20.000 xu thử nghiệm** ban đầu. Ví gara độc lập với bàn bài. Xe đã mua giữ nguyên giá tại lúc mua.

<p>
<img alt="Gara khi chơi trên màn hình dọc" src="garage/gallery-portrait.png" width="230">
<img alt="Sóng Xanh và bảng giá" src="garage/roadster-portrait.png" width="230">
</p>

## Mô hình và kiểm tra

[Garage.blend](../../models/Garage.blend) chứa các bộ phận của phòng. [gallery.py](../../models/town/gallery.py) dựng sàn, trần, bệ, tường và các chi tiết trang trí. Dùng Blender 4.3 và phông Noto Sans Bold. Chạy `blender -b -t 3 --python-exit-code 1 -P models/town/dealer.py` để cập nhật phòng và mặt tiền. Lệnh `npm run models:garage` dựng lại cả [Roadster.blend](../../models/Roadster.blend) và [Safari.blend](../../models/Safari.blend).

Bên ngoài, hai phiên bản mặt tiền nằm trong `bay.bin`. Bên trong, `salon.bin` chỉ chứa kiến trúc. Bảy bệ dùng trực tiếp lưới xe đầy đủ ở mọi khoảng cách. Hai bản sơn dùng chung hình học với xe gốc và tách vật liệu. Phòng hiển thị tất cả người chơi cùng khu vực, cùng tầng. Góc máy vẫn tuân theo phối cảnh và vật cản.

Chạy `npm run dev -- --port 3746`, sau đó chạy `python3 tools/check-garage.py` với Playwright và Chromium để thử di chuyển, xem xe, mua, gọi xe và chuyển phòng. Dùng `npm test` để kiểm tra tuyến đi, cửa, giao dịch và đồng bộ nhiều người chơi.

## Lime R

Tên tạm của mẫu xe xanh chanh trong ảnh tham khảo. Mặt nạ graphite có hai đường gân thu về giữa, đèn viền chữ V và chóa chia ngăn. Yếm nhọn ôm hai hốc gió. Bánh trước để trần, không có dè hay tai bắt dè. Hai bên xe có lốc máy khác màu, một bên lộ xích, bên kia có pô đầu xanh và ống xả ghép từng đoạn.

![Lime R nhìn chéo từ trước](garage/lime.jpg)

| Mặt trước | Mặt sau |
| --- | --- |
| ![Đèn và hai hốc gió](garage/lime-front.jpg) | ![Đuôi xe và miệng pô](garage/lime-rear.jpg) |
| ![Hông trái và xích](garage/lime-left.jpg) | ![Hông phải và cổ pô](garage/lime-right.jpg) |

[Xem gần phần đầu và mép yếm](garage/lime-detail.jpg)

## Satria F150

Dè trước màu đen có đầu ngắn vát nhọn, mép cuộn và tai bắt ốc liền với vỏ. Dè quay theo phuộc. Cụm đèn dọc, thân đen xám và chữ F150 màu đỏ giúp nhận ra xe từ xa. Giữa các nan hoa có đĩa phanh đục lỗ. Phía trái là xích vàng, gắp giằng chéo và lò xo xanh. Phía phải có cổ pô đổi màu ở mối hàn và lon pô bọc carbon.

![Satria F150 nhìn chéo từ trước](garage/satria-hero.jpg)

[Cận cảnh dè trước](garage/satria-guard.jpg) · [Góc chéo cạnh phuộc](garage/satria-detail.jpg) · [Hông trái](garage/satria-side.jpg) · [Đầu xe](garage/satria-head.jpg) · [Đuôi xe](garage/satria-back.jpg) · [Hai bạn cùng đi](garage/satria-seat.jpg)

Cả hai xe máy mới đều có hai chỗ. Chọn **Đi một mình** hoặc chọn một bạn thú trong đội hình hiện tại. Người ngồi sau nghiêng trái và ôm eo người lái. Ghế sau dùng chung phiên chơi trên máy.

## Obsidian Manta 07

![Manta nhìn chéo từ trước](garage/manta-hero.jpg)

Biến thể mini có một chỗ. Khoang lái rộng và thấp, có lòng ghế, tựa hai bên và khoảng để chân dưới vô-lăng. Hai tay bám vô-lăng khi đánh lái. Đuôi thú được ẩn sau tựa ghế trong thời gian lái để tránh xuyên vỏ. Khi xuống xe, đuôi hiện lại. Nhân vật giữ nguyên tỉ lệ khi đi bộ.

[Nhìn từ trên](garage/manta-top.jpg) · [Hông xe](garage/manta-side.jpg) · [Cánh trước](garage/manta-head.jpg) · [Cánh sau và đèn phanh](garage/manta-back.jpg) · [Ghế lái](garage/manta-seat.jpg) · [Nhìn từ sau vô-lăng](garage/manta-wheel.jpg)

Chọn **Manta → Lái xe**. Bánh trong cua đánh lái nhiều hơn bánh ngoài và quãng đường lăn được tính riêng cho bốn bánh. Khi đang lái, dùng **Góc nhìn** hoặc **V** để đổi giữa góc sau xe, trên cao và thứ nhất. [Các phím điều khiển](README.md#nhà-xe)

## Dựng xe và kiểm tra

- Mở [Lime.blend](../../models/Lime.blend), [Satria.blend](../../models/Satria.blend) hoặc [Manta.blend](../../models/Manta.blend) bằng Blender 4.3.2. Các cụm phuộc, bánh và vô-lăng có trục xoay riêng.
- Chạy `npm run models:sport` để dựng lại cả ba tệp Blender và các gói `public/*.bin` tương ứng. Lệnh ghi đè đầu ra. Hãy lưu riêng bản chỉnh tay. Nét chữ nhỏ dùng Liberation Sans Bold nếu có sẵn trong hệ thống. Các chữ lớn SATRIA và F150 được vẽ riêng.
- `models/sport.py` chứa hai mẫu xe máy. `models/manta.py` chứa xe đua. `models/coachwork.py` dùng các hàm hình học của `models/motor.py`, tạo tấm vỏ có bề dày, UV, bóng tiếp xúc và gói glTF nén gzip. Bản web dùng chung dữ liệu xe giữa kho, gara và thị trấn.
- Chạy `node --test tests/sport.test.js` để kiểm tra lưới đã xuất, khoảng hở trên lốp trước của Lime R và Satria, vị trí tay và hông của 11 thú, kích thước tay chân, ghế sau, phanh, đánh lái và các cầu vòm. Dùng `npm test` cho toàn bộ dự án.

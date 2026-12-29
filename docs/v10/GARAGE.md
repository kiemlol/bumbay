# Nhà xe ở Thị trấn Vịnh Bông

Ở thị trấn, chọn **Điện thoại → Nhà xe** hoặc nhấn **V**. Bạn cũng có thể mở **Túi đồ → Xe**. Kéo ngang ngay trên mẫu xe hoặc nhấn mũi tên để xoay. Cả hai mục dùng cùng kho xe. Khi đang ở trại, bạn có thể xem kho và xoay xe. Hãy về thị trấn để lái.

## Gara ô tô

Chọn **Đến gara** hoặc **Khám phá → Gara ô tô** để đi tới cửa hàng cạnh Casino. Khi tự đi bộ, đến gần cửa rồi chọn **Vào gara**. Chọn một trong ba thẻ dưới bục xoay, xem xe từ các góc rồi chọn **Mua xe → Xác nhận**. Màn hình xác nhận hiển thị cả số dư sau giao dịch. Xe đã có dùng được ngay với nút **Lái xe**.

| Mẫu xe | Kiểu xe | Giá V10 |
| --- | --- | --- |
| Sóng Xanh | Mui trần xanh ngọc, sọc kem | 7.900 xu |
| Safari Nắng | Địa hình cam, khung bảo vệ và bánh dự phòng | 11.900 xu |
| Obsidian Manta | Xe đua một chỗ | Có sẵn |

Mỗi tài khoản bắt đầu với **20.000 xu thử nghiệm** riêng cho gara. Số dư này độc lập với bàn bài. Bốn xe máy và Manta tiếp tục có sẵn. Bản Sites lưu các giao dịch theo tài khoản trong DB. Bản HTML ngoại tuyến lưu riêng trong trình duyệt.

<p>
<img alt="Cửa gara cạnh Casino" src="garage/storefront.png" width="218">
<img alt="Sóng Xanh và bảng giá trên bục trưng bày" src="garage/song-xanh.png" width="218">
<img alt="Bảy mẫu đã sở hữu trong Túi đồ" src="garage/inventory.png" width="218">
</p>

![Safari Nắng trong sảnh khi xoay ngang màn hình](garage/safari.png)

Nguồn Blender nằm ở [Garage.blend](../../models/Garage.blend), [Roadster.blend](../../models/Roadster.blend) và [Safari.blend](../../models/Safari.blend). Chạy `npm run models:garage` từ thư mục gốc với Blender 4.3 và phông Noto Sans Bold để dựng lại. Lệnh cập nhật riêng mặt tiền và LOD trong thư viện thị trấn. Sảnh, xe và đèn được tải theo nhu cầu. Chạy `python tools/check-garage.py` khi Vite đang chạy tại cổng 3746 để kiểm tra trên trình duyệt cục bộ.

Các ảnh dưới đây dùng lưới xe của bản web và ánh sáng trong Nhà xe. Chọn ảnh để xem kích thước đầy đủ.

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
- `models/sport.py` chứa hai mẫu xe máy. `models/manta.py` chứa xe đua. `models/coachwork.py` dùng các hàm hình học của `models/motor.py`, tạo tấm vỏ có bề dày, UV, bóng tiếp xúc và gói glTF nén gzip. Bản web tải từng mẫu mới khi chọn lần đầu.
- Chạy `node --test tests/sport.test.js` để kiểm tra lưới đã xuất, khoảng hở trên lốp trước của Lime R và Satria, vị trí tay và hông của 11 thú, kích thước tay chân, ghế sau, phanh, đánh lái và các cầu vòm. Dùng `npm test` cho toàn bộ dự án.

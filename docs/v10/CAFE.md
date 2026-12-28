# Cà phê Mây

Từ **Khám phá → Cà phê Mây**, thú sẽ tự chạy qua phố, chờ cửa mở và bước vào quán. Bạn cũng có thể tự đi đến trước cửa và dừng hai giây. Biểu tượng cửa ở góc trên bên phải đưa bạn trở ra phố.

![Quầy pha chế và lối vào quán](cafe.jpg)

## Ngồi chơi và đứng xem

- Dùng cần, WASD hoặc phím mũi tên để đi. Chạm một bàn ở xa hoặc chọn trong **Xem tám bàn** để đi đến bàn đó. Vuốt khoảng trống để xoay camera, nhấn **R** để đặt lại.
- Khi ở gần, chạm mặt bàn, bấm **Vào bàn** hoặc nhấn **E**. Ghế đầu tiên giữ bàn trong khi bạn chọn trò ngay trên mặt nỉ và chọn mức cược 5, 10, 20 hoặc 50 xu.
- Mỗi lần ngồi có 500 xu ảo. Xu dùng riêng tại bàn, không nạp hay rút và không có giá trị quy đổi. Mỗi ván trừ trước phần cược. Người thắng UNO hoặc Tiến lên nhận tổng cược. Xì dách so từng tay với nhà cái, hòa hoàn cược.
- Chủ bàn bấm **Bắt đầu** khi có ít nhất hai người. Có thể chọn **Thêm máy** để thử ngay. Máy chỉ xuất hiện theo yêu cầu, có chữ **Máy** cạnh tên và chiếm một ghế.
- Bấm **Tham gia** để ngồi đúng bàn đang tiếp cận. Người vào giữa ván giữ ghế ngay và nhận bài vào lần chia tiếp theo. Bàn đầy khóa tham gia. Có thể bấm **Xem bàn** để nhìn từ trên xuống mà vẫn đứng ngoài.
- Khi chọn trò, camera nhìn xuống toàn bộ mặt bàn. Từ lúc mở hoặc tham gia bàn, camera đi theo mắt của thú. Vuốt ngang để quay đầu, vuốt dọc để nhìn lên hoặc xuống. Bấm biểu tượng mắt hoặc nhấn **R** để nhìn về giữa bàn.
- Hai tay đỡ bài sát mép bàn. Chạm trực tiếp vào lá để chọn, chạm lại để bỏ chọn. Nếu có hơn 13 lá UNO, bấm **Bài 1 / 2** để chuyển trang. Các lá đã chọn vẫn được giữ khi chuyển trang.
- Người cùng bàn và khách đi ngang thấy hướng quay đầu, động tác cầm, rút và đánh bài. Khi nhìn vào bài trên tay người khác, mặt trong hiện chú hề, mặt ngoài là lưng bài Bump Bay. Các lá đã đánh hiện công khai trên bàn. Bấm tim hoặc hoa để chào.
- **Đứng dậy** rời ghế. Nếu đang đánh, cần xác nhận bỏ ván. Khi chủ bàn rời đi, một người còn ngồi sẽ tiếp quản. Bàn trở lại trống khi người thật cuối cùng rời ghế.

## Ba trò chơi

| Trò | Số người | Bài ban đầu | Cách chơi |
| --- | --- | --- | --- |
| UNO | 2–6 | 6 lá | Chọn lá trùng màu hoặc ký hiệu. Đánh được nhiều lá cùng số hoặc cùng ký hiệu. Lá đầu phải hợp lệ, lá cuối xác định màu. +2 và +4 cộng dồn. Tia chớp phạt rút ba. Tàng hình và đảo chiều chuyển phạt. Hô UNO tự động khi còn một lá. |
| Tiến lên | 2–4 | 13 lá | Luật miền Nam rút gọn. Người giữ lá nhỏ nhất đã chia mở vòng. Chọn lá lẻ, đôi, sám, sảnh, đôi thông hoặc tứ quý. Bấm **Gợi ý** để chọn một bộ hợp lệ. Bỏ lượt phải chờ vòng mới. |
| Xì dách | 2–6 | 2 lá | Nhà cái luân phiên, đi cuối và giữ đủ cược để đối chiếu từng người. Dằn từ 16 điểm, riêng nhà cái từ 15. Có xì bàng, xì dách, ngũ linh và quắc. Khi kết thúc, đối chiếu các tay bài và số xu ngay trên bàn. |

Mỗi lượt người chơi có 20 giây. Hết thời gian, hệ thống rút trong UNO, đánh bộ hợp lệ hoặc bỏ lượt ở Tiến lên, rút hoặc dằn theo ngưỡng trong Xì dách. Nút **?** cung cấp hướng dẫn ngay trong quán.

## Chạy và kiểm tra

Dùng Node.js 24 cho máy chủ thử nghiệm. Chạy `npm ci`, sau đó `npm run dev`. Mở hai cửa sổ cùng máy chủ, chọn hai thú khác nhau và vào cùng quán. Mỗi cửa sổ có phiên riêng. Dùng một cửa sổ để chọn bàn, cửa sổ thứ hai để tham gia. Thử thêm một người quan sát khi ván đã bắt đầu. Bản Sites riêng tư vẫn áp dụng quyền truy cập của chủ sở hữu.

- `npm test` chạy cả bộ kiểm thử. `node --test tests/cafe.test.js tests/cafe-view.test.js` kiểm tra luật chơi, ghế ngồi, quyền riêng tư, vị trí mắt và tay của 11 thú, vùng chạm từng lá, chuyển trang, hoạt ảnh đánh bài và phản hồi mạng đến muộn.
- `npm run models:cafe` dựng lại `models/Cafe.blend` và `public/cafe.bin` bằng Blender 4.3.2 từ `models/town/cafe.py`. Mặt bàn, ghế và đèn dùng chung lưới. Tám tâm bàn nằm trên hai hàng cách nhau 11 m ở cả hai trục. Phần đi lại dùng va chạm riêng quanh từng bàn và từng ghế.
- `npm run offline` tạo `dist/BumpBay.html`. Bản này chơi với bạn máy ở chế độ ngoại tuyến. Máy chủ Vite cho phát triển và xem thử dùng cùng API với SQLite trong bộ nhớ. Khi khởi động lại máy chủ cục bộ, quán trở về trạng thái trống.
- `npm run worker` tạo `dist/client` cho tài nguyên tĩnh, `dist/server/index.js` cho Worker và `dist/drizzle` cho lược đồ D1. Worker cần liên kết `DB` và tài nguyên `ASSETS`. Máy chủ nhận yêu cầu POST cùng nguồn tại `/api/cafe`. Áp dụng các tệp SQL trong `drizzle/` theo thứ tự trước khi chạy máy chủ.

Giao diện phản hồi ngay khi chọn ghế, mở bàn hoặc đứng dậy. Nếu có người giành ghế trước, giao diện khôi phục trạng thái đã xác nhận và báo lý do. Máy chủ chia bài, kiểm tra lượt đánh và tính xu. Trong ván, mỗi phiên chỉ nhận giá trị các lá trên tay mình. Mỗi lượt có mã riêng để loại thao tác tới muộn. Bản ghi phòng có số phiên bản để hai người tranh ghế không thể cùng ngồi. Máy khách nhận vị trí và trạng thái định kỳ, nội suy chuyển động giữa hai lần nhận. Phiên không gửi tín hiệu trong 45 giây được dọn ở yêu cầu tiếp theo. Chỉ phần bên trong quán dùng phòng chơi chung.

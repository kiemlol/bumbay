# Thị trấn Vịnh Bông · Bản thử nghiệm V10

![Toàn cảnh thị trấn trong game](overview.jpg)

## Một vòng thị trấn

| Khu vực | Thử trong game |
| --- | --- |
| [Quảng trường Cá Voi](square.jpg) | Đi thẳng vào Sinh tồn, ghé [đài phun nước](spray.jpg), rung chuông, [lên sân khấu](show.jpg), đánh trống hoặc ngồi ghế và kéo ngang để xoay góc nhìn. |
| [Phố Cánh Buồm](food.jpg) | Rẽ trái để thử cà phê, bánh mì, cá nướng, thời trang và kem. Phố sau có giếng ước và khách sạn. |
| [Công viên San Hô](park.jpg) | Rẽ phải đến [sân bóng](sports.jpg), [vòng quay](wheel.jpg), đu quay hoa và [hồ cá koi](pond.jpg). |
| [Bờ biển Sao Mai](sail.jpg) | Theo lối đi bộ qua khu nghỉ đến bến. Chọn thuyền để đi một vòng vịnh hoặc đến cuối cầu tàu để mở Câu cá. |
| [Đảo Dã Ngoại](island.jpg) | Qua [cầu treo](bridge.jpg), mở giỏ bánh và tới hải đăng. Chọn Khám phá → Quảng trường để đi về. |

Chạm nút tương tác hoặc nhấn E khi đứng gần điểm đến. Chạm **Rời đi**, di chuyển hoặc nhảy để dừng hoạt động. **Bản đồ** và **Khám phá** tự dẫn đường, có thể dừng giữa chừng bằng thao tác điều khiển. Một số điểm như quán ăn chỉ phát hoạt ảnh ngắn. Áo quần dùng chung Tủ đồ của V9. Lời chào ở sảnh là tương tác với các thú trong máy. Chế độ hai người vẫn dùng chung thiết bị.

## Cách chạy

Dùng Node.js 22.12 trở lên và trình duyệt WebGL 2. Từ thư mục gốc của repo, chạy những lệnh sau.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 3746 --strictPort
```

Để tạo bản web độc lập, chạy `npm run build` và phục vụ thư mục `dist/`. Khi phục vụ dưới một đường dẫn con, dùng `npm run build -- --base=/v10/` rồi đặt toàn bộ thư mục kết quả vào đường dẫn đó. `npm run offline` đóng gói lại từ gốc thành `dist/BumpBay.html`, bao gồm cả model thú và thị trấn. Không cần Blender để chạy hoặc build web.

## Dữ liệu và đồ họa

- `src/town.js` dùng hệ tọa độ mét, trục Z âm hướng ra biển. Vị trí công trình, vật cản, cổng trò chơi, cầu và bến tàu được dùng chung cho scene, bản đồ và va chạm. Chỉ số cổng theo thứ tự trong `src/rules.js`.
- `src/walk.js` lưu lưới đường đi và kiểm tra đường ngắm giữa các góc rẽ. Lộ trình ưu tiên khoảng hở để nhân vật có thể nghiêng khi chạy. Trong ngõ hẹp, lộ trình dùng khoảng hở của chế độ đi bộ. `src/plaza.js` điều khiển việc đi, hủy tuyến và tương tác. `src/physics.js` dựng vật cản tĩnh cho sảnh trong Rapier.
- `src/chart.js` vẽ bản đồ từ lớp đường và đường bờ của scene. `src/main.js` xử lý thao tác chạm, điều hướng và mở các menu có sẵn.
- `src/port.js` giữ góc máy đi bộ V9. Camera riêng theo khoang vòng quay, thuyền, sân khấu và toàn cảnh. `src/boardwalk.js` giữ các hoạt động từ sảnh cũ.
- `src/scenery.js` đọc gói model, chia nhóm theo loại và mức chi tiết, loại vật ngoài tầm nhìn, ẩn công trình chắn thú trước camera, cập nhật chuyển động và hiệu ứng. `src/landscape.js` tạo atlas vật liệu, mặt đường, nền cát, mặt biển, phản chiếu độ phân giải thấp, khí quyển, mây và đảo xa. Cảnh biển dùng khoảng cách đến bờ để ước tính độ sâu. Nền đi bộ và mặt cầu cùng cao độ để tránh bậc hẫng. Vườn đá và các công trình có vùng chắn riêng.
- `src/view.js` điều chỉnh số điểm ảnh của sảnh theo thời gian khung hình trung bình. Khi chuyển vào trò chơi, bộ dựng hình dùng lại thông số V9.

## Chỉnh model

Mở `models/Vinh-Bong.blend` bằng Blender 4.3.2 để xem 44 model gốc, UV Surface và lớp màu Pigment. Các mẫu nằm theo hàng để xem và chỉnh riêng. Vị trí trong game do mã sắp xếp. Thư viện được dựng từ `models/town/` với `shops.py`, `landmarks.py`, `flora.py` và `pier.py` dùng chung công cụ trong `kit.py`.

Chạy `npm run models:town` từ thư mục gốc để dựng lại cả thư viện Blender và `public/bay.bin`. Lệnh dùng phông Noto Sans Bold tại `/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf` cho chữ tiếng Việt. Lưu riêng các thay đổi thủ công trước khi chạy vì lệnh này ghi lại cả hai tệp từ script. `pack.py` tạo thêm một bản LOD cho mỗi mẫu, tính che khuất xung quanh đỉnh, lượng tử hóa vị trí theo milimét và nén gzip. Game tải `bay.bin` trực tiếp bằng bộ đọc trong `scenery.js`.

## Kiểm tra

```sh
npm test
npm run offline
```

Để kiểm tra hình ảnh, chạy máy chủ phát triển như trên rồi mở một terminal mới có Python, Playwright và Chromium tại `/usr/bin/chromium`.

```sh
python tools/check-town.py /tmp/bump-town http://127.0.0.1:3746/ square wide square-tall bench-wide overview map-tall
PORT=3746 python tools/venues.py
```

Bỏ danh sách tên cảnh để chụp tất cả vị trí của công cụ. Công cụ chụp sảnh đặt nhân vật tại từng vị trí cố định trong bản phát triển. Các bài kiểm thử di chuyển chạy độc lập với bộ ảnh này.

- 71 bài kiểm thử tự động đã qua. Bộ thử kiểm tra lối đi từ các điểm xuất phát đến chín cổng, di chuyển giữa 19 điểm, rời đảo qua cầu, ngõ hẹp, vị trí trả nhân vật, góc quay, thuyền, dữ liệu model và các cơ chế V9.
- Khi quét lưới 1 m, 11.182 vị trí đi được đều tìm thấy đường đến đích được chọn cho vị trí đó. Trong đợt rà đầu, 46 vị trí cần dùng khoảng hở nhỏ hơn để thoát khỏi ngõ.
- Đã dựng thử sảnh [dọc](square-tall.jpg), [ngang](wide.jpg), [bản đồ](map-tall.jpg) và chín minigame ở cả hai chiều bằng Chromium với SwiftShader. Không ghi nhận lỗi WebGL trong các khung hình kiểm tra.
- Đã kiểm tra luồng cảm ứng mở toàn cảnh, chọn thú, đấm, tự đi đến ghế, đứng dậy, xoay màn hình và mặc trang phục. Ở [góc ngang gần ghế](bench-wide.jpg), nhãn vị trí ẩn khi nút tương tác hiện để giữ khoảng trống phía trên đầu nhân vật.
- Đã mở Sinh tồn từ bản đồ trên bản build web, bắt đầu trận, di chuyển, nhảy, đấm và tạm dừng. Trình duyệt Cloud chặn đường dẫn cục bộ `file://`. Bài kiểm tra ngoại tuyến nạp nội dung HTML từ gói đã giải nén qua Playwright khi ngắt mạng.
- Phép đo trước và sau tối ưu ở cùng khung hình 960 × 540 cho thấy số tam giác gửi tới bộ dựng hình giảm từ 956.259 xuống 650.315 tại quảng trường và từ 727.255 xuống 400.986 ở bến tàu. Các lần đo gồm lượt dựng bóng và phản chiếu nếu được bật.
- Chưa đo FPS, giới hạn nhiệt, bộ nhớ hay độ ổn định phiên dài trên điện thoại thật. Khi nghiệm thu, nên ưu tiên chạy từ quảng trường ra bến, qua cầu, đổi chiều màn hình khi đi thuyền và quay lại từ Câu cá.

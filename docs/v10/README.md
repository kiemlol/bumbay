# Thị trấn Vịnh Bông · Giáng sinh bên Sông Ngân

[Chơi thử riêng tư](https://bump-bay-winter.j2mc-3675.chatgpt.site) · [Bản đồ](map-tall.jpg) · [Dọc](square-tall.jpg) · [Ngang](wide.jpg) · [Ban đêm](night.jpg)

![Toàn cảnh thị trấn trong game](overview.jpg)

## Dạo phố

Ở quảng trường, kéo ngang trên khoảng trống để xoay trọn vòng, kéo dọc để thay đổi độ cao. Trên bàn phím, nhấn **R** để về hướng mặc định. Hướng tiến của cần ảo và các phím di chuyển đi theo góc nhìn. Kéo sát viền cần để chạy nhanh.

Cây và nhà vẫn ở nguyên chỗ kể cả khi đứng khuất. Hai ảnh bên dưới dùng cùng tọa độ nhân vật. Chỉ góc nhìn thay đổi.

| Đứng sau cây thông | Xoay đi để nhìn thấy thú |
| --- | --- |
| ![Cây ở trước máy](behindTree.jpg) | ![Xoay quanh nhân vật](clearTree.jpg) |

Ba cầu nối hai bờ sông. Qua cầu giữa để tới nhà Sinh tồn, rẽ trái ghé [Cà phê Mây](food.jpg), tiếp tục qua phố bánh để đi [cầu Sao Bắc](bridge.jpg) đến [Đảo Dã Ngoại](island.jpg). Ở phía đông có [sân khấu Vỏ Sò](show.jpg), [vòng quay](wheel.jpg) và [bến thuyền](sail.jpg). Đu quay hoa có sân riêng tại [công viên San Hô](park.jpg), gần [hồ cá koi](pond.jpg). Mở **Khám phá** để đi đến 19 điểm, gồm cả [ghế ven sông](bench-wide.jpg) và [đài phun](spray.jpg).

## Chín nhà trò chơi

**M** mở bản đồ. Chạm tên trò chơi để tự đi, chạm cửa khi nhìn từ phía trước hoặc tự điều khiển. Đứng yên hai giây trong phạm vi cửa để vào. Bước ra khỏi vùng chờ, đấm hoặc nhảy sẽ ngắt đếm. Hai cánh trượt sang bên, thú [bước qua ngưỡng cửa](entry-tall.jpg) rồi tới màn hình chọn trận. Khi chọn **Về sảnh**, thú [đi ra](exit-tall.jpg) và dừng bên ngoài vùng chờ.

| Số trên bản đồ | Điểm đến | Dấu hiệu nhận biết |
| --- | --- | --- |
| 1 | [Sinh tồn](hall-night.jpg) | Trạm cứu hộ, tháp đôi và phao |
| 2 | [Bóng đá](sports.jpg) | Bóng và dàn đèn sân cỏ |
| 3 | [Săn kho báu](mine.jpg) | Hầm mỏ pha lê |
| 4 | [Vượt sóng](surf.jpg) | Mái uốn thành sóng |
| 5 | [Chuyền bom](forge.jpg) | Quả bom và ngòi lửa |
| 6 | [Lây nhiễm](lab.jpg) | Phòng thí nghiệm |
| 7 | [Đua xe](car.jpg) | Lốp xe và cờ ca rô |
| 8 | [Câu cá](port-tall.jpg) | Cá lớn trên mái, cửa quay ra bến |
| 9 | [Giữ tiệc](cake.jpg) | Bánh kem nhiều tầng |

## Câu tự do và đổi mùa

Đứng gần mép nước ở [bờ sông](cast-tall.jpg), bờ biển, [trên cầu](cast-bridge-tall.jpg), bến, hồ hoặc đài phun. Chạm **Câu cá** rồi chờ tín hiệu cá cắn. Bấm **Giật!** khi nút đổi sang vàng. Bàn phím dùng **C**. Giật sớm hay để quá lâu sẽ tuột cá. Bấm **Cất cần**, đi bộ hoặc nhảy để dừng. Số cá bắt được tính trong phiên chơi sảnh, độc lập với trận Câu cá.

**Cài đặt** lưu hai lựa chọn trên trình duyệt. Ánh sáng tự động khởi đầu lúc 15 giờ và chạy đủ một ngày sau tám phút thời gian chơi. Có thể chọn ngày, [chiều](sunset.jpg) hoặc đêm cố định. [Thông Giáng sinh](festive-tall.jpg) có đèn sáng dần khi nắng tắt. **Trời ấm** bỏ tuyết và thay thông trang trí bằng cây thường, giữ đường đi và kiến trúc. [Xem cùng quảng trường khi trời ấm](summer.jpg).

## Chạy và kiểm tra

Dùng Node.js 22.12 trở lên và trình duyệt WebGL 2.

```sh
npm ci
npm test
npm run offline
npm run dev -- --host 127.0.0.1 --port 3746 --strictPort
```

`npm run build` tạo bản web trong `dist/`. Với đường dẫn con, dùng `npm run build -- --base=/v10/`. `npm run offline` đóng gói thêm `dist/BumpBay.html`, có cả model và phông chữ. Không cần Blender để chạy game.

Khi máy chủ phát triển đang chạy, dùng Python, Playwright và Chromium tại `/usr/bin/chromium` để thử thêm.

```sh
python tools/check-winter-input.py http://127.0.0.1:3746/
python tools/check-town.py ../winter-shots http://127.0.0.1:3746/ square square-tall wide night behindTree clearTree entry-tall exit-tall cast-tall cast-bridge-tall
PORT=3746 python tools/venues.py
```

## Chỉnh model và cảnh

- `models/Vinh-Bong.blend` có 57 mẫu chỉnh được, lớp màu Pigment và UV Surface. Mở bằng Blender 4.3.2. `models/town/festival.py` dựng thông tám tầng, cầu vòm có đèn treo và chín nhà. `shops.py`, `landmarks.py`, `flora.py`, `pier.py` dùng chung công cụ trong `kit.py`.
- Chạy `npm run models:town` khi cần dựng lại từ script. Lệnh ghi lại cả tệp Blender và `public/bay.bin`. Sao lưu chỉnh sửa thủ công trước khi chạy. Chữ tiếng Việt cần phông Noto Sans Bold tại `/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf`.
- `pack.py` giữ 17 mẫu cũ trong thư viện Blender. Gói web chứa 40 mẫu đang dùng và phiên bản nhẹ cho chế độ toàn cảnh. Thuộc tính `fixture` đánh dấu bóng đèn, cửa kính và bảng hiệu trước khi tính bóng tiếp xúc.
- `src/town.js` quản lý vị trí theo mét, bờ sông, cầu, đường bờ và vật cản. `chart.js`, `walk.js`, `physics.js` dùng chung dữ liệu này. `door.js` dùng hướng mặt tiền để xử lý cả cửa quay về phía biển. `plaza.js` điều khiển di chuyển và tương tác.
- `season.js` điều khiển thời gian, màu trời, sương, hạt tuyết, ánh đèn và hai cánh cửa. `landscape.js` tạo lớp phủ mặt đất và phản chiếu. `scenery.js` giữ model chi tiết khi đi bộ, kể cả ở tiền cảnh. Sương bắt đầu sau nhân vật 9 m theo chiều sâu khung nhìn và đặc dần trên 35 m tiếp theo. Vật thể tĩnh chỉ được bỏ qua khi toàn bộ hộp bao đã ngoài khung hoặc sau mặt phẳng sương đặc.
- `waterfront.js` thử hướng và tầm quăng theo đường bờ, mép cầu và cao độ từng mặt nước. `angling.js` tính vị trí cần theo lòng bàn tay và hướng người câu.

## Kết quả kiểm thử

- 78 bài kiểm thử tự động đã qua. Có kiểm tra đường đi giữa 19 điểm, chín nhà, ra vào cửa hai chiều, xoay camera, va chạm và hiển thị khi nhân vật bị che.
- Lưới cách 0,5 m có 9.828 điểm đi được trên cầu, bến hoặc dọc bờ trong vùng câu. Đã kiểm tra có đích thả phao hợp lệ ở các điểm này, đồng thời thử riêng hồ và đài phun.
- Chromium với SwiftShader đã chạy chuỗi thao tác kéo, đặt lại hướng, đổi ánh sáng và mùa, câu cá và đi qua đủ chín cửa rồi trở về. Bài thử điều khiển chạy theo đồng hồ mô phỏng và bỏ qua khung vẽ giữa các mốc kiểm tra.
- `tools/venues.py` đã kiểm tra cả chín trò trên Chromium ở 780 × 1688 và 1688 × 780. Cả 18 lượt dựng hình đều không có lỗi WebGL hoặc mất ngữ cảnh. Bản HTML đóng gói cũng đã mở được khi trình duyệt ngoại tuyến.
- Chưa đo tốc độ khung hình, nhiệt độ hoặc mức dùng bộ nhớ trên iPhone thật. Khi camera nhìn xuyên qua vị trí một công trình, vật đó có thể che kín nhân vật cho tới khi người chơi xoay góc nhìn.

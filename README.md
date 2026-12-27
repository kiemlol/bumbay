# Bump Bay · Thị trấn Vịnh Bông

Bản V10 trên nhánh `feature/v10-bay-town` thay sảnh bằng thị trấn ven biển. Mốc gốc là V9 `b69bbbb`. Bản chính thức vẫn là V9 cho đến khi chủ dự án duyệt.

![Quảng trường Cá Voi](docs/v10/square.jpg)

- **Bản đồ** mở bằng nút ở sảnh hoặc phím M. Chạm đất trên bản đồ để đi bộ, chọn một trong chín trò chơi để tìm đường đến cổng, hoặc chọn **Toàn cảnh** để nhìn cả vịnh.
- **Khám phá** đưa thú đến 19 điểm. Thử ngồi vòng quay, biểu diễn, ăn bánh, đi thuyền hoặc sang đảo. Đến gần thú khác rồi chạm **Chào** hoặc nhấn E để nghe gợi ý.
- [Ảnh trong game, kiến trúc, cách dựng lại model và kiểm thử V10](docs/v10/README.md)

## Tài liệu gốc của V9

V9 là bản chính thức trên nhánh `main` của [kiemlol/bumbay](https://github.com/kiemlol/bumbay). Game web dùng Three.js, Rapier và các model được chỉnh sửa bằng Blender.

[Bản chơi thử riêng tư](https://bump-bay-stride.j2mc-3675.chatgpt.site) · [Kết quả kiểm thử](KIEM-THU.md) · [Video đối chiếu V8 và V9](videos/Buoc-chay-va-va-cham.mp4)

Bản chơi thử yêu cầu tài khoản chủ sở hữu. Để tự chạy từ mã nguồn, dùng các lệnh trong phần Chạy mã nguồn bên dưới. Lựa chọn thú và trang phục được lưu riêng trên từng địa chỉ web.

## Thử trong game

1. Chọn Bắp hoặc Bơ ở sảnh. Kéo nhẹ cần để đi bộ, kéo đến khoảng hai phần ba để chạy thường. Đưa cần sát viền để chạy nhanh. Mốc vào là 82% bán kính, mốc thoát là 70%.
2. Giữ cần ngang, quan sát lúc tay qua vai và lúc chân đổi trụ. Chạy thẳng vài giây, đảo hướng rồi thả cần. Lặp lại khi xoay dọc hoặc ngang máy.
3. Chạy chéo vào bồn cây lá phong, tiếp tục giữ cần để trượt qua cạnh bồn. Thử tiếp ở gian hàng, góc nhà, ghế, giếng, trống và trụ cổng. Chạy qua lối hẹp giữa hai gian hàng bằng Mè.
4. Chạy ngang qua một bạn ở sảnh rồi quay lại. Quan sát cả hai nhân vật, đặc biệt lúc bị hất nghiêng và lúc lấy lại thăng bằng. Đổi kiểu chân trong Cài đặt để thử lại.

## Video và tệp

Trong repo, mở `videos/Xem-cham.html` để chọn cảnh, lặp, tua từng hình hoặc giảm tốc. Trên máy chặn HTML tải về có thể mở trực tiếp MP4.

- `Buoc-chay-va-va-cham.mp4` đặt V8 ở trên và V9 ở dưới. Chín đoạn phát ở tốc độ chơi rồi phát chậm hai lần.
- `Camera-60Hz.mp4` đặt hai bản cạnh nhau với cùng vùng cắt từ camera dọc trong game, sau đó phát chậm bốn lần.
- `Bump-Bay-V9.mp4` chỉ phát V9 ở tốc độ thường.
- Sau khi chạy `npm run offline`, `dist/BumpBay.html` chứa sẵn game để mở ngoại tuyến trên trình duyệt hỗ trợ WebGL 2. Trên iPhone nên dùng đường dẫn riêng tư trong Safari.

## Chỉnh sửa

Dùng Blender 4.3.2 mở `models/BayMotion-V9.blend`. Trong NLA Editor, chọn armature và bật riêng một track. Các track mặc định tắt để giữ dáng gốc. Có thể sửa khóa trong Action Editor. Mỗi thú có 12 chuyển động gốc và 7 chuyển động ghi từ mô phỏng ở 30 khung/giây. `models/BayMotion-V9.glb` xuất 28 đoạn vừa ghi. `models/BayRig.blend` và `models/BayRig.glb` giữ bộ xương gốc.

| Thú | Armature |
| --- | --- |
| Bơ | CorgiRig |
| Mây | MochiRig |
| Mè | PandaRig |
| Bắp | ChirpRig |

Các hậu tố của Action gồm StrideTurn, Sprint, TreeGlance, BodyContact, Combo, StumbleRise và CarryThrow. Cảnh va chạm ghi theo hệ tọa độ nhân vật để dễ chỉnh động tác. Trong game, va chạm do Rapier giải trực tiếp theo đầu vào. `public/crew.glb` là tệp nhân vật gốc dùng trên web.

## Chạy mã nguồn

Dùng Node.js 24 và npm trong thư mục chứa `package.json`.

```sh
npm ci
npm run dev -- --host 127.0.0.1
npm test
npm run offline
```

Để ghi lại chuyển động vào tệp mới sau khi sửa, hãy sao lưu hai tệp BayMotion-V9 nếu đã chỉnh thủ công. Lệnh Blender dưới đây tạo lại hai tệp này từ BayRig.blend.

```sh
node tools/record-rig.mjs models/recording.json
blender -b -t 2 --python-exit-code 1 -P models/bake-v9.py -- models/recording.json
blender -b models/BayMotion-V9.blend --python-exit-code 1 -P tools/check_blend.py
```

Mã chính nằm ở `src/balance.js` và `src/motion.js` cho nhịp bước, `src/puppet.js` và `src/compliance.js` cho lực khớp, `src/leg.js` cho giới hạn tại hông, `src/plaza.js` và `src/physics.js` cho va chạm, `src/display.js`, `src/port.js` và `src/view.js` cho nội suy khi hiển thị.

## Đo và ghi đối chiếu

Để so sánh với V8, đặt mã nguồn V8 đã cài gói phụ thuộc bên cạnh thư mục V9. Kiểm tra bằng Chromium dùng Python 3 và Playwright. Công cụ dựng video dùng FFmpeg có bộ mã hóa libx264 và phông Noto Sans Bold. Các công cụ này chỉ phục vụ kiểm thử. Chơi qua web không cần cài chúng.

Đo thời gian CPU sau khi tắt các tác vụ dựng hình khác.

```sh
node tools/browser-bench.mjs ../BumpBay-8 tmp-benchmark
python tools/bench-browser.py tmp-benchmark
node tools/tracking.mjs ../BumpBay-8 --all
node tools/tracking.mjs . --all
```

Để quay lại, mở hai máy chủ Vite cục bộ tại cổng 3778 cho V8 và 3769 cho V9. Chạy các lệnh sau từ thư mục V9, trong đó thư mục xuất video tách khỏi tệp đã bàn giao.

```sh
mkdir -p tmp-benchmark/film tmp-benchmark/videos
frames=tmp-benchmark/film
output=tmp-benchmark/videos
STRIDE=1 PORT=3778 python tools/film.py "$frames/old" 672x378 0-148 1000-1050 2000-2041 3000-3050 4000-4050 5000-5041
STRIDE=1 PORT=3769 python tools/film.py "$frames/new" 672x378 0-148 1000-1050 2000-2041 3000-3050 4000-4050 5000-5041
TRACK=1 PORT=3778 python tools/film.py "$frames/track8" 390x844 0-95 > "$frames/track8.log"
TRACK=1 PORT=3769 python tools/film.py "$frames/track9" 390x844 0-95 > "$frames/track9.log"
python tools/compare-v9.py "$frames" "$output"
python tools/viewer.py "$output"
```

Cảnh bồn cây ở giây 6,10 có trong `reports/Bon-cay.jpg`. Mốc 7,2 giây cho thấy phản ứng khi Bơ va vào Mây. Các góc máy kiểm thử dùng cùng thao tác trên hai phiên bản. Bản quay camera 60 Hz dùng trực tiếp góc nhìn ở sảnh.

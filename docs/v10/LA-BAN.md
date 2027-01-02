# Thị trấn Vịnh Bông · Quảng trường La Bàn

[Bản thử trên VM riêng](https://bumpmap.style.dev/) · Nhánh `feature/v10-compass-bay` tách từ `feature/v10-freestyle-server` tại `50dc206`. Mã mời và SQLite của bản thử nằm riêng trên máy thử.

![Quảng trường La Bàn và đảo hải đăng trong game](vinh-la-ban.jpg)

## Tham quan

- Chọn **Bản đồ → Toàn cảnh** để xem cả thị trấn. Chạm **Trở về mặt đất** để tiếp tục. Trên bản đồ, chạm đường đi hoặc chọn một trong chín nhà game để tự chạy tới.
- Đi vòng đài cá voi theo hướng bắc để tới sân khấu, tháp đồng hồ, hai bãi cát và cầu ra Đảo Dã Ngoại. Khách sạn Vịnh Bông nằm trên doi đất tây bắc. Từ sân lát hoa gió của khách sạn có thể đi dạo đến bãi cát.
- Hai cầu vòm ngang đưa người chơi từ hoa gió sang vòng quay ở phía tây và khu mua sắm ở phía đông. Lầu Ngọc Trai ở góc đông bắc có ghế ngồi dưới mái vòm. Casino và gara vẫn ở phố phía đông.
- Đài cá voi nằm tại tâm la bàn. Loa ở cạnh bồn hoa phía tây nam. Đi về phía nam qua cổng Vịnh Bông để đến Phố Hội.
- Hồ sơ mới bắt đầu vào **mùa đông** như trên nhánh máy chủ chính. Đổi mùa và thời điểm trong Cài đặt để xem hoa anh đào, dừa và ánh đèn về đêm. Lựa chọn đã lưu vẫn có hiệu lực.

## Kiểm tra bản `6da2558`

![Giữ Tiệc, cổng Vịnh Bông, Lầu Ngọc Trai, Bến Thuyền và Bếp Vịnh trong game](loi-di-la-ban.jpg)

Đường vòng có 24 đèn đứng trên vỉa hè, cách mép đường 1,08 m cả ở đoạn thẳng và khúc cua. Đường dạo quanh quảng trường và hải đăng có thêm 18 đèn. Khoảng cách nhỏ nhất giữa hai cột tăng từ 2,71 m lên 8,53 m. Hai bồn hoa thấp thay cho dừa bên trụ cổng. Cây cao tập trung dọc mép nước và khu nghỉ. 15 ghế hướng về mặt nước, tâm đảo hoặc lối vào lầu. Trên bờ tây, mỗi cặp ghế nằm hai bên một cây anh đào.

### Đối chiếu với `feature/v10-freestyle-server`

Trong 234 tệp thuộc ứng dụng, máy chủ, tài nguyên, cơ sở dữ liệu và bộ đóng gói, 208 tệp giống hệt ở hai nhánh. Đã kiểm tra 26 tệp khác biệt theo nhóm dưới đây. Các tệp Blender nguồn, công cụ dựng model, tài liệu và kiểm thử được tính riêng. Mốc đối chiếu là `50dc206` trên GitHub. Đây là phép đối chiếu mã, không đọc dữ liệu riêng trên máy chủ chính.

| Nhóm | Đã đối chiếu và khôi phục | Phần riêng của La Bàn |
| --- | --- | --- |
| Chi tiết cảnh | Khi đi lại, cùng một đối tượng luôn dùng lưới đầy đủ. Bỏ ngưỡng lùi 35 m và tiến lại 31 m từng áp dụng cho cây, bồn hoa, đá và đài phun. Trong thị trấn, chỉ chế độ Toàn cảnh dùng lưới giản lược. Sương và khoảng đổ bóng giữ quy tắc của bản chính. | Lưới mới của bờ đá, cây, hoa, cá voi và kiến trúc. Chỉ nhà che người chơi mới mờ ở thị trấn. |
| Camping | Bản chính có ngưỡng 21 m riêng cho phong, anh đào và đèn trên đảo. Đã bỏ ngưỡng này theo yêu cầu giữ chi tiết. Vật cản giữa camera và người chơi vẫn được xử lý như ở bản chính. | Thông nền và thông ven đường dùng hai mẫu cố định theo vị trí. Cây không đổi mẫu khi camera di chuyển. |
| Khám phá, ghế và bản đồ | Khôi phục đủ 17 lối tắt, cùng tên, thứ tự và biểu tượng. Ghế ven sông và Ghế ngắm cầu mỗi loại có một lối tắt. Khôi phục nhãn Sông Ngân. | Vẫn ngồi được tại từng ghế. Tư thế, bóng, vị trí tiếp cận và tâm camera đi theo hướng ghế. Bản đồ, điểm ngắm và góc nhìn đài cá voi theo địa hình mới. |
| Đường đi, bơi và câu | Khôi phục chiều cao va chạm nhà game 6,5 m và tháp đồng hồ 5 m. Khôi phục khoảng chừa đầu và mép cầu khi tìm vị trí quăng, thu dây và bơi. Không câu từ cầu vòm hoặc đài cá voi. | Tính dọc và ngang theo trục của từng cầu. Điều chỉnh phạm vi bơi theo bờ mới, nhận diện vùng sông ở hai hồ, đưa vị trí thuyền và đá vào kiểm tra va chạm. |
| Đèn, cửa và mùa | Khôi phục cách hiện cửa casino, gara, hiệu ứng đèn trong Toàn cảnh và cường độ hải đăng. Giữ mùa đã lưu, mặc định mùa đông cho hồ sơ mới. | Vệt sáng bám vị trí cầu, cổng, mái vòm và đèn mới. Cửa và mái mờ cùng mặt tiền. |
| Online, tương tác và nội dung | Mã xử lý tài khoản, dữ liệu, kết nối, đồng bộ, casino, điện thoại, Bumbook, nhạc, đòn đánh, hoạt ảnh nhân vật và luật các trò chơi giữ nguyên. | Trong `server/live.js` chỉ đổi cách đặt các điểm vào quanh đài phun. Nhân vật máy thứ ba có điểm đứng mới trên đất. Cập nhật tọa độ loa dùng chung, vị trí các điểm tương tác và tệp cảnh cho cả hai kiểu đóng gói. |

Có thể kiểm tra lại phạm vi bằng `git diff --name-status 50dc206 6da2558 -- src server public drizzle deploy index.html vite.config.js package*.json portable.mjs tools/package-vm.mjs`. Kiểm thử `tests/winter.test.js` kiểm tra đúng lưới tại đúng tọa độ của từng mẫu khi lùi xa, tiến lại và thoát Toàn cảnh. `tests/boulevard.test.js` kiểm tra đường đi và 1.120 đường ngắm từ 70 góc đứng trên hai tỷ lệ màn hình. Mỗi góc kiểm tra thân, đầu, hai bên vai, lối vào và ba điểm trên mặt tiền. Đây là các góc mẫu, người chơi vẫn có thể chủ động xoay camera sau cây hoặc cột đèn.

## Hướng dẫn giữ nguyên cơ chế khi sửa bản đồ

Máy chủ lấy tâm quảng trường từ `src/coast.js` và vị trí loa từ `src/station.js`. Khi đưa lên máy thử cần cập nhật cả ứng dụng và máy chủ.

- Camera thị trấn kiểm tra đoạn thẳng từ ống kính tới nhân vật. Chỉ khách sạn, nhà game và dãy cửa hàng chuyển dần đến độ đục 24% khi che người chơi. Cửa, mái và mặt tiền dùng chung một mức. Cây, ghế, cổng, đèn, sân khấu, lầu ngắm cảnh và đài phun giữ nguyên. Camera ở camping, casino và gara giữ cách xử lý của bản chính.
- Đường vòng rộng 9 m. Dùng `boulevard` khi chỉnh vạch đường và `headland()` khi chỉnh phần đất phía sau khách sạn. Kiểm tra lại `tests/boulevard.test.js` để các bồn cây, ghế, đèn và công trình nằm ngoài mép đường, ô tô và xe máy đi được hai chiều.
- Cây, hoa và đá dùng các mẫu Blender trong `models/town/arboretum.py` và `granite.py`. Thân, vây và đuôi cá voi trong `tidepool.py` khớp với đầu vòi trong `src/fountain.json`. Vách đá thác và đá dọc bờ hồ được dựng trong `src/camp/trail.js`. Giữ các điểm treo đèn trên cây phong, cây hoa ở camping trùng vị trí trong `src/camp/islets.js`.

## Ảnh kiểm tra trong game

[Đài cá voi ở tâm quảng trường](dai-ca-voi.jpg) · [Góc nhìn xuyên qua khách sạn](sau-khach-san.jpg) · [Cây phong và đá ven hồ ở camping](ho-thong.jpg)

Đứng trước khách sạn Vịnh Bông và xoay camera ra sau tòa nhà. Khi nhân vật khuất sau mặt tiền, vẫn thấy được cả nhân vật và đường nét công trình. Xoay camera về phía đường để xem nhà trở lại bình thường. Lặp lại cạnh cây, ghế hoặc đài cá voi để kiểm tra các vật này luôn hiện rõ.

## Dựng và kiểm tra

Dùng Node 24 và `npm ci`. Lưới đã đóng gói nằm ở `public/marina.bin`. Khi sửa mẫu, dùng Blender 4.3 với `npm run models:marina` để dựng lại tệp này và `models/La-Ban.blend` từ `models/town/marina.py`. Dựng lại cây của Trại Hồ Thông bằng `npm run models:lake` để tạo `public/lake.bin` và `models/Ho-Thong.blend`. Đổi phiên bản tệp ở cả `src/scene-data.js` và `portable.mjs` khi phát hành lưới mới.

- `src/coast.js` mô tả bờ, vịnh và đảo. `src/quays.js` tạo các đoạn lan can. `src/town.js` dùng chung vị trí, va chạm và hệ tọa độ dọc, ngang của cầu cho điều khiển, Rapier, điểm chạm và hoạt động dưới nước.
- `src/mosaic.js` vẽ mặt đường và hoa gió trên cùng nền với bản đồ. Khi sửa đường bờ, cập nhật `src/menu/shore.png` bằng `coastMask()` từ `src/chart.js`. Khi sửa quảng trường, kiểm tra lại 40 điểm vào trong `server/live.js`.
- `npm test` kiểm tra đường đi, cửa, chuyển cảnh, xe, câu cá, ghế ngồi, mô hình và các phiên online. `node tools/check-water.mjs` kiểm tra đường bơi về bờ trên lưới 3 m.
- `npm run offline` tạo tệp HTML độc lập. `npm run build:vm` tạo gói online trong `dist/vm`. Chạy lệnh dựng bản offline trước vì Vite làm mới thư mục đầu ra.
- Bản online dùng năm tệp riêng trong `client/radio`. Có thể tạo chúng bằng `bash tools/prepare-radio.sh /đường/dẫn/AudioGame` với bộ âm thanh của chủ dự án trước khi dựng bản VM. Giữ các tệp này bên ngoài Git. Kiểm tra mã mời, tải lưới, phát âm thanh theo đoạn và kết nối WebSocket trên máy thử.

## Vận hành riêng

Chỉ dùng miền thử và máy thử ghi trong biên bản bàn giao. Khi cập nhật tiếp, giữ bản trước, sao lưu SQLite bằng cơ chế backup của SQLite và giữ lại cấu hình riêng của dịch vụ. Trình cài `deploy/install.sh` kiểm tra tổng SHA-256 và sức khỏe dịch vụ. Khi cần quay lại bản trước, khôi phục liên kết `/opt/bump-bay/current` trỏ tới thư mục phát hành cũ trên cùng máy thử và khởi động lại dịch vụ. Với lần cài đầu, có thể dừng riêng dịch vụ thử. Không có migration tài khoản hay thay đổi bảng dữ liệu ở bản đồ này.

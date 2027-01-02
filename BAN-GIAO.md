# Bản thử Quảng trường La Bàn

Xem [hướng dẫn và ảnh trong game](docs/v10/LA-BAN.md). Nhánh `feature/v10-compass-bay` lấy nền online `50dc206`. Miền `bumpmap.style.dev` chạy riêng trên `vm-ca071fc3f1b7443b9a8023f4a6574916`. Chỉ cập nhật máy này cho vòng thử bản đồ. Giữ riêng mã mời, khóa phiên, nhạc và SQLite. Chờ chủ dự án duyệt trước khi hợp nhất.

## Bản đang chạy · Đua xe bốn map · `bay-0eff234`

- Đã triển khai mã `0eff234` lên [bản thử](https://bumpmap.style.dev/), sao lưu và kiểm tra SQLite trước khi chuyển phiên bản. Dịch vụ đang hoạt động, đăng nhập, trang game, trang đua, dữ liệu bốn map và health check đều trả đúng kết quả.
- Thay hoàn toàn đua xe Neon cũ bằng bốn đường đua từ `kiemlol/Duaxe`. Dùng nhân vật, trang phục và xe gara Bump Bay, chỉ chọn được xe đã sở hữu. Đua hiện theo cơ chế nguồn gốc, một người chơi cùng năm đối thủ máy.
- Đạt 339/339 kiểm thử, tạo được bản VM và offline. Kiểm tra trên Chromium cả bốn map, SH, Dream, Manta, tạm dừng, trao giải, xem lại, trở về và mở lại cuộc đua. [Báo cáo và ảnh](docs/v10/DUA-XE.md), [hướng dẫn dữ liệu](cup/README.md).
- Bản thử chạy riêng trên VM đã ghi ở trên. Nhánh chính `feature/v10-freestyle-server` vẫn giữ riêng, chưa hợp nhất.
- Chưa bổ sung phòng đua nhiều người thật. Nguồn Duaxe sử dụng năm đối thủ máy. Nếu phát triển tiếp phần này cần thiết kế phiên đua và mô phỏng đồng bộ trên máy chủ.

## Bản trước · `bay-6da2558`

- [Bản thử La Bàn](https://bumpmap.style.dev/) đã chạy mã `6da2558`. Đã sao lưu và kiểm tra SQLite trước khi chuyển phiên bản. Bản dự phòng là `releases/bay-8ff10fc`. Đã xác nhận HTML, ba gói JavaScript, hai gói model, WebSocket và `/healthz` qua miền thử. Nhánh và máy chủ chính giữ nguyên.
- [Ảnh năm vị trí](docs/v10/loi-di-la-ban.jpg) và [kết quả đối chiếu với bản chính](docs/v10/LA-BAN.md). Đã dọn lối vào Giữ Tiệc, cổng Vịnh Bông, Lầu Ngọc Trai, Bếp Vịnh và Bến Thuyền. Đèn đi dọc mép đường. Các ghế có hướng ngồi và lối tiếp cận riêng.
- Đã bỏ việc giảm chi tiết theo khoảng cách khi đi lại ở thị trấn và trên các đảo camping. Chế độ Toàn cảnh thị trấn vẫn dùng mẫu nhẹ. Chỉ các tòa nhà ở thị trấn mờ khi chắn nhân vật. Khôi phục lối tắt Khám phá, chiều cao va chạm, khoảng chừa đầu cầu khi bơi và câu, hiệu ứng đèn và cách hiện cửa theo bản chính.
- Đạt 322/322 kiểm thử, gồm 1.120 đường ngắm ở hai tỷ lệ màn hình. Kiểm tra thêm 2.090 điểm bơi về bờ và 40 kết nối đồng thời với máy chủ cục bộ. Đã xem ảnh game trên Chromium dọc và ngang, ngày và đêm. Bản HTML vào được thị trấn khi ngắt mạng. Các dịch vụ online như radio cần máy chủ. Chưa đo hiệu năng trên iPhone thật.

## Bản trước · Vịnh Bông và Trại Hồ Thông · `bay-8ff10fc`

- Dời khách sạn ra doi đất tây bắc, dọn đường vòng hai chiều và đưa đài cá voi về giữa la bàn. Cây, bồn hoa và đá dùng mẫu mới. Camping có thêm thông, phong, anh đào, đá bờ hồ và vách đá thác mới.
- Chỉ các tòa nhà tại thị trấn mờ dần khi chắn nhân vật. Cảnh vật khác vẫn hiện rõ. Đã khôi phục cách chọn mùa của nhánh `feature/v10-freestyle-server` và giữ cơ chế góc nhìn cũ ở các bản đồ khác.
- Gói ứng dụng và máy chủ ở commit `8ff10fc` đã chạy tại [bản thử](https://bumpmap.style.dev/). Đã sao lưu và kiểm tra SQLite trước khi chuyển phiên bản. Đường dẫn bản trước là `/opt/bump-bay/releases/bay-97ee858`. Đã xác minh đăng nhập, mã ứng dụng, hai tệp mô hình và WebSocket qua tên miền thử.
- Đạt 317/317 kiểm thử, 2.090 điểm bơi về bờ và thử 40 kết nối đồng thời ở máy cục bộ. Đã xem ảnh Chromium dọc và ngang, ngày và đêm, thử nạp HTML khi ngắt mạng. Chưa đo trên điện thoại thật.

---

# Bump Bay · Bàn giao Casino

**Bản `e46b565` nằm trên nhánh `feature/v10-freestyle-server`.** Giữ nguyên `main` và mẫu bài đã duyệt.

## Khớp hàm của 11 nhân vật

- Các mẫu dùng khớp hàm dưới `Jaw` gắn vào đầu `Face`. Khớp `Tongue` đi theo hàm và nâng đầu lưỡi. Môi liền với da mặt, khoang miệng lõm vào bên trong. Cốm có hai hàng răng so le và lợi. Mây có cặp răng cửa. Bắp có hai phần mỏ, vòm họng và lưỡi riêng.
- Dùng **Nhảy múa → Hút hơi** để xem miệng mở, ngậm khi lơ lửng và mở lại khi xì hơi. Gió bám theo khoảng giữa hai môi. Bản này chưa thu âm hay truyền giọng nói.
- Để mô phỏng tiếng nói, đặt `f.mouthOpen` từ 0 đến 1 trên từng nhân vật trước `actor.pose`. `src/mouth.js` lọc mức dưới 0,045 và làm mượt khi mở, khép. Góc xoay khi nói đạt tối đa 31% góc Hút hơi, khoảng 4,3–5,5 độ tùy loài. Giá trị 0 giúp khép miệng giữa hai từ. Bỏ thuộc tính này để trả về biểu cảm mặc định. Khi bổ sung mic, cần nối tín hiệu tại máy người nói và truyền độ mở cho các máy khác.
- Dựng lại bằng Blender 4.3 với `npm run models:portraits`. Các nguồn nằm ở `models/mouth.py`, `models/fighters.py` và `models/rig.py`. Khi xuất phiên bản tiếp theo, đổi mã lưu đệm ở cả `src/actors.js` và `portable.mjs`. Bản hiện tại dùng `jaw1`.
- Đạt **314/314 kiểm thử**, dựng xong HTML ngoại tuyến và gói VM. Đã đo chuyển động của môi và mỏ trên lưới 3D của 11 mẫu, kiểm tra khép hàm, tách tín hiệu hai người chơi và ưu tiên động tác Hút hơi. Đã xem trên Chromium dọc và ngang ở thị trấn, ban ngày và ban đêm, với góc người thực hiện và người quan sát mô phỏng. Chưa thử trên iPhone thật.

## Va chạm, đấm và Hút hơi

- Khi đi bộ trong thị trấn, camping, gara và hai tầng casino, hai người chơi chặn bước của nhau và có thể lách ngang. Khi bấm **Đấm**, nhân vật ưu tiên người chơi ở gần trên cùng bản đồ, sau đó mới chọn thú máy. Trong **2,2 m**, nhân vật quay về mục tiêu và ra đòn. Đến **4,3 m**, nhân vật có thể bước tới trong tối đa 0,59 giây nếu đường đi thông. Kéo cần di chuyển hoặc nhảy để hủy bước. Bốn lần bấm nhanh kể cả trong lúc áp sát vẫn nối thành chuỗi đấm và đá.
- `src/playmates.js` dùng tọa độ mới nhất cho va chạm và tọa độ nội suy cho hình ảnh. `server/spar.js` kiểm tra người chơi, khu vực, hướng, khoảng cách, độ cao, nhịp đánh và lần chạm. Máy chủ quyết định lực, gửi phản ứng qua `server/live.js` và loại tín hiệu lặp. Đòn đánh chỉ có tác dụng vui, không ảnh hưởng bài hay xu. Tọa độ đi bộ vẫn do máy khách báo lên.
- Chọn **Nhảy múa → Hút hơi** và bấm **Dừng** để xì hơi. `src/balloon.js` giữ điểm xuất phát và tính đường bay cao khoảng ba ô gạch. `src/air-art.js` điều khiển hàm, gió, chuyển động và góc nhìn. Chỉ biến dạng phần thân và áo theo thân. Các phiên nhận hai mốc thời gian để vẽ chuyển động. Camera chỉ theo nhân vật của chính mình. Động tác xì hơi kết thúc trong 2 giây.
- Đạt 312/312 kiểm thử, dựng được HTML ngoại tuyến và gói VM. Đo khớp và tỉ lệ cả 11 thú mặc áo. Thử hai phiên Chromium ở thị trấn, camping, gara và hai tầng casino, có bỏ qua lệnh vẽ khi đo mạng. Kiểm tra lại bản dựng VM tại máy thử với hai người chơi cách nhau 3,8 m, thấy đúng một lần trúng, di chuyển bị chặn ở 1,84 m và bay xong trở lại vị trí cũ. Kiểm tra riêng hình WebGL dọc, ngang, ban ngày, hoàng hôn và ban đêm, cả từ phía người đứng xem. Chưa thử trên iPhone thật.

## Trạng thái ngủ, tầm hiện tên và nhạc khi trở lại

- Năm chữ Z bay theo đường cong từ bên phải đầu lên trên. Khi xoay máy, chữ vẫn ở bên phải màn hình so với đầu. Tên và danh hiệu giữ cùng độ cao như lúc thức. Vị trí và hoạt ảnh nằm trong `src/sleep.js`.
- `inNameRange` trong `src/plate-layer.js` giới hạn bảng tên ở **16 m**, khoảng 8 ô gạch theo ảnh tham khảo. Đo trên mặt đất từ nhân vật hoặc ghế đang ngồi. Giới hạn này chỉ áp dụng cho tên và danh hiệu của người chơi khác. Tầm nhìn nhân vật, trạng thái ngủ và đồng bộ mạng giữ nguyên.
- `src/broadcast.js` chuẩn bị tệp nén của bài đang nghe với ưu tiên thấp khi âm thanh đã phát. Khi trở lại sau thời gian dài, game dùng tệp này để tua tới đúng nhịp chung. `src/radio.js` đồng bộ lại với máy chủ. Tệp được lưu đệm riêng theo phiên bản do `server/vm.js` cung cấp. Trình duyệt có thể tải thêm khoảng 30–41 MiB cho mỗi bài chưa có trong bộ nhớ đệm. Game bỏ qua bước này nếu trình duyệt báo tiết kiệm dữ liệu hoặc mạng 2G.
- Đạt **300/300 kiểm thử**, dựng thành công HTML ngoại tuyến và gói VM. Ảnh WebGL ở thị trấn cho thấy cả hai người chơi ở khoảng 15,8 m và 18,8 m, chỉ người gần có tên. Kiểm tra hai phiên Chromium trong gara, camping và hai tầng casino, có tắt lệnh vẽ 3D khi kiểm tra đồng bộ.
- Đo đầu ra âm thanh ở bản VM chạy trên máy thử. Giả lập chuyển tab, cộng 625 giây vào thời gian ngủ và ngắt kết nối tới máy chủ thử nghiệm sau khi đã chuẩn bị tệp. Lần đo cuối có tiếng sau 0,16 giây trên Chromium và 1,09 giây trên WebKit. Khi ép toàn bộ trình duyệt ngoại tuyến, WebKit có thể chặn cả tệp cục bộ. Thử khôi phục cả kết nối mạng lẫn máy chủ có tiếng lại sau 1,29 giây. Trường hợp WebKit chặn tệp và máy chủ vẫn mất kết nối cần đợi luồng trực tuyến. Chưa đo trên iPhone thật.

## Khung tên người chơi và danh hiệu

- Mở **Chọn thú → Bảng tên** hoặc **Cài đặt → Khung tên và danh hiệu**. Xem thử 20 tổ hợp với chân dung thú và tên Bumbook. Khung mặc định là Sóng ngọc, danh hiệu là Mới. Bốn khung còn lại, VIP và Lão luyện cho phép đổi tự do. Chỉ hiện bảng tên trên đầu người chơi khác. Trong casino, trạng thái lượt và số lá nằm dưới khung. Camera tại bàn có người chơi khác chừa chỗ cho khung và đồng hồ.
- Mở khóa Admin bằng mã mời riêng khi vào game hoặc ngay trong bảng chọn. Mã dùng được nhiều lần và chỉ cấp danh hiệu. Quyền gắn với hồ sơ đăng nhập theo cookie. Xem [hướng dẫn vận hành](deploy/README.md#bảng-tên-và-mã-mời-admin) trước khi đổi mã. Mã chỉ đặt trong cấu hình riêng, không đưa vào GitHub.
- `src/nameplates.js` quy định các giá trị hợp lệ. `src/plate-art.js` và CSS dùng chung cho bản xem trước và các map. `server/phone.js` kiểm tra quyền ghi, `server/database.js` giữ danh sách hiển thị trong bộ nhớ. Dữ liệu phát trực tuyến và dữ liệu bàn bài lấy cùng hồ sơ. Không dùng nội dung danh hiệu do máy khách tự gửi trong gói di chuyển.
- Đã đạt 297 kiểm thử và cả hai bản dựng ngoại tuyến, VM. Đã thử hai phiên Chromium ở thị trấn, gara, camping, hai tầng casino và khi ngồi bàn. Kiểm tra giao diện dọc, ngang, đổi ngay lúc đứng yên, từ chối mã thường, lưu và tải lại. Một số lượt thử bỏ qua lệnh vẽ 3D để kiểm tra đồng bộ. Đã kiểm tra khung hình WebGL trong thị trấn, UNO và Mèo nổ. Chưa thử trên iPhone thật.

## Tốc độ vào game và chuyển khu

- Bản `48dfbee` mở luồng tải thị trấn ngay ở màn hình chờ. Âm thanh và trò chơi khởi động song song. Game vẫn đợi vị trí vào thị trấn và khung hình đầu tiên. Xe và các bản xem trước được chuẩn bị riêng. Nếu mở kho khi xe đang tải, game hiện ảnh xe và chỉ cho lái khi mô hình đã sẵn sàng.
- `src/scene-data.js` dùng Cache Storage cho tệp bản đồ lớn. Trình duyệt vẫn có thể xóa bộ nhớ đệm. Tệp phiên bản của mô hình và ảnh trong thư mục gốc được lưu riêng trên máy một năm. **Khi thay nội dung, nhớ đổi tham số `?v=` của tệp ở mã tải và trong `portable.mjs`.** Trang đăng nhập và dữ liệu của người chơi không nằm trong bộ nhớ đệm này.
- Nhân vật bước qua cửa thì game bắt đầu tải đúng khu đã chọn. Khi trở lại gara, camping hoặc casino trong cùng phiên, game dùng cảnh đã dựng. Nếu khung hình mất hơn 180 ms, màn chờ sẽ hiện lại. Khi tải lại cả trang, máy phải dựng lại cảnh 3D dù đã có tệp.
- Cả 293 kiểm thử, bản đóng gói ngoại tuyến và bản VM đều đạt. Thử trên Chromium cục bộ với màn hình 390 × 844 và WebGL phần mềm. Trong một lượt so sánh, vào lần đầu từ 14,96 xuống 9,47 giây, tải lại từ 13,73 xuống 12,57 giây. Bản mới chỉ yêu cầu `bay.bin` một lần sau hai lần vào. Đã mở và mở lại cả ba khu trên bản đo có gắn công cụ kiểm tra. Thử riêng với tệp Manta bị trì hoãn 8,5 giây và tắt lệnh vẽ để tách thời gian tải, thị trấn mở trước khi xe tải xong. Chưa đo trên iPhone thật.

## Nam châm, đặt lại bom và giữ ghế

- Lá [Yêu cầu](docs/v10/casino-099c3ef/nam-cham.jpg) có biểu tượng nam châm. Khi ra bài, camera lùi ra để người chơi chạm vào một đối thủ còn bài. Đối thủ chọn một lá để đưa như trước.
- Sau khi dùng xẻng, người chơi có **5 giây** để [đặt lại bom](docs/v10/casino-099c3ef/dat-bom.jpg). Số 1 là trên cùng. Có nút đặt ở đáy, trên cùng và ngẫu nhiên. Hết giờ máy tự chọn ngẫu nhiên. [Màn hình ngang](docs/v10/casino-099c3ef/dat-bom-ngang.jpg) hiển thị tối đa 33 vị trí. Chỉ người dùng xẻng nhận bảng chọn.
- Ở cả hai tầng, máy đánh thay khi người chơi chuyển tab hoặc đóng trình duyệt giữa ván. Vào lại bằng cùng phiên trình duyệt khi ván đang diễn ra để về đúng ghế. Người vắng khi tính xu sẽ tự rời bàn. Nút **Rời bàn** vẫn có hiệu lực ngay.
- `src/cafe/room.js` giữ nguyên bài, ghế, mức cược và thời hạn. `server/table-stream.js` tiếp tục chạy đồng hồ kể cả khi toàn bộ trình duyệt đã đóng. `server/cafe.js` kiểm tra phiên, `/api/arrival` báo tầng của ván đang chơi và `src/main.js` mở lại đúng tầng.
- Bản `099c3ef` đã triển khai lên [Bump Bay Online](https://bump-bay-vn.style.dev/). Cả 291 kiểm thử đều đạt. Kịch bản bảy phiên tại máy thử đã xác nhận một lượt dùng nam châm, bảy lần gỡ, quyền xem bài, thứ hạng và xu cuối ván. Qua tên miền thật, mỗi tầng trả đúng 8 bàn.
- Đã thử trên Chromium với màn hình cảm ứng giả lập, kiểm tra chọn nhân vật, đổi hướng màn hình, đóng và mở lại tab ở VIP. Máy chủ thử nghiệm chạy với dữ liệu riêng. Chưa kiểm tra trực tiếp trên iPhone.

## Cập nhật đồng bộ bàn chơi

- **Bản trước đã triển khai `bay-e5149d7` lên [Bump Bay Online](https://bump-bay-vn.style.dev/).** Đã kết nối qua `wss://bump-bay-vn.style.dev/api/live` và xác nhận mỗi tầng trả đúng 8 bàn. Phiên kiểm tra đã rời cả hai tầng.
- `server/table-stream.js` gửi phần thay đổi qua kết nối `/api/live`, kiểm soát quyền xem bài từng người và đặt hẹn giờ cho bạn máy. `src/cafe/connection.js` tự đồng bộ lại khi thiếu bản cập nhật, thử lại bằng HTTP sau 650 ms và giữ thời điểm ném khi xác nhận đến muộn. `src/cafe/room.js` lưu mã thao tác trong lần ghi bài để tránh xử lý hai lần. `src/cafe/deal.js` giữ nguyên đường bay của lá bài khi máy chủ xác nhận.
- Đã đạt 280/280 kiểm thử, dựng thành công HTML ngoại tuyến và VM. Trên Chromium thử ngắt WebSocket ngay khi úp bài, máy tự nối lại, tay từ 5 lá còn 4. Thử bốn phiên với phản hồi chậm 1,8 giây và cố tình bỏ qua một lần cập nhật, tất cả nhận đúng một quả bom, hai lượt úp và cùng phiên bản bàn. Bảy phiên khác đã kiểm tra bài riêng, cắt dây, ném đồ và quyết toán ván Mèo nổ sáu người ở hai tầng.
- Chạy `node tools/bench-casino.mjs` sau khi dựng VM. Ba lượt thử cục bộ, mỗi lượt 40 phiên trên 8 bàn UNO, xử lý đủ 120 lệnh và 4.680 cập nhật tới các máy khác, không ngắt kết nối. Thời gian xác nhận trung vị 40–55 ms trong môi trường thử. Chạy lại trên VM 2 vCPU với SQLite riêng trong bộ nhớ, cả 120 lượt được xác nhận. Trung vị 23 ms, phân vị 95 là 52 ms, chậm nhất 55 ms. Kết quả đo qua mạng nội bộ của VM, chưa bao gồm đường truyền di động. Cần đo thêm trên iPhone thật.
- Để cập nhật máy chủ, đối chiếu bản đang chạy, sao lưu SQLite, giữ nguyên cấu hình và 5 tệp riêng trong `client/radio`, kiểm tra gói và dùng `deploy/install.sh`. Bản dựng `e5149d7` dùng `/assets/main-CyhWcEly.js`. Không đưa tệp nhạc, cấu hình hoặc dữ liệu người chơi lên GitHub.

## Cập nhật góc nhìn và tương tác trong Casino

- [Người bốc trúng bom](docs/v10/casino-7a1109c/tu-boc-bom.jpg) giữ góc nhìn từ ghế, lá lớn giữa màn hình và nút Gỡ. [Người khác](docs/v10/casino-7a1109c/nguoi-khac-boc.jpg) thấy lá và thanh thời gian trên đầu thú bốc trúng. Khi [xoay camera](docs/v10/casino-7a1109c/xoay-goc-nhin.jpg), lá vẫn gắn với thú.
- Sau khi bị loại, [camera nhìn xuống toàn bàn](docs/v10/casino-7a1109c/xem-ban.jpg). Vuốt dọc để thay đổi độ cao, vuốt ngang để xoay quanh bàn. Thú đã bị loại không xoay đầu theo camera.
- Dùng [Úp chảo](docs/v10/casino-7a1109c/up-chao.jpg) rồi chạm trực tiếp vào thú. Khi chơi bình thường, chạm thú khác để [chọn món đồ](docs/v10/casino-7a1109c/tuong-tac.jpg). Hiệu ứng [bom khói](docs/v10/casino-7a1109c/bom-khoi.jpg), ném đá, vỏ chuối và bánh kem chỉ để trêu bạn. Mỗi người chờ 4,5 giây giữa hai lần ném.
- Xem `src/cafe/orbit.js` cho camera và chọn thú, `playthings.js` cho đạo cụ, `seated.js` cho cử động, `room.js` và `survival.js` cho trạng thái bàn. Các kiểm thử nằm ở `tests/cafe-*.test.js`.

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

Bản `7a1109c` đạt 273/273 kiểm thử tự động, gồm 43 kiểm thử Casino. Đã dựng thành công bản VM và HTML ngoại tuyến. Đã thử thao tác chạm, kéo và gỡ bom bằng Chromium với WebGL phần mềm, dùng trạng thái ván đặt trước để so sánh các góc nhìn dọc và ngang. Cần kiểm tra thêm trên iPhone thật. Máy chủ đóng gói chạy thử cục bộ với bảy phiên độc lập. Cả hai tầng nhận cùng sự kiện ném trong từng bàn, vẫn giữ kín bài và từ chối ném lặp. Ván Mèo nổ sáu người đã tính xu sau khi năm người bị loại.

### Hồ sơ kiểm tra bản trước `ea53aff`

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
- Bản đang chạy là `/opt/bump-bay/releases/bay-e46b565`. Bản liền trước là `bay-1297fe9`. Kiểm tra lại liên kết `/opt/bump-bay/current` trước lần cập nhật tiếp theo.
- Gói mã ban đầu có SHA-256 `22560cd4373b36c5f8bf6035680f1321d784250b49c90aa5de4f87e16a2877c9`. Thư mục `client/radio` được sao chép nguyên vẹn tại VM. Giữ nhạc, cấu hình, cơ sở dữ liệu và các bản sao lưu ngoài GitHub.
- SHA-256 của gói đầy đủ đã cài là `7a52d56cbb29729eb6de1c4746c8ce16f44774029052f7d6d34998574f79713e`. [Danh sách 101 tệp](docs/v10/jaw-e46b565/build-vm.sha256) có SHA-256 `19b798cd3db69083a6dfbc988fac1fec79d314b935433495c9f31a332d48fc69`. Đã đối chiếu đủ 101 tệp tại VM. Qua HTTPS, đã kiểm tra `/healthz`, trang sau đăng nhập và nội dung của `/assets/index-k3kKkbL1.js`, `/assets/main-Dw_j0MI7.js`, `/assets/scene-worker-WCkAbbWg.js`, `/crew.glb?v=jaw1` và `/friends.bin?v=jaw1`.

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

# Kiểm tra di chuyển trên máy chủ Bump Bay Online

Nhánh thử nghiệm `experiment/v10-movement-guard` được tách từ `feature/v10-freestyle-server` tại `ffadd38261975c108e5bf6fd504d5f3efefc5c25`. Bản thử [BumpAnti](https://bumpanti.style.dev/) dùng dịch vụ `bumpanti.service` trên VM thử nghiệm riêng, cổng 3211. Dữ liệu và khóa được giữ riêng trong `/var/lib/bumpanti/` và `/etc/bumpanti/`. Bản chính dùng dịch vụ `bump-bay` trên VM khác. Không dùng trình cài đặt của bản chính cho BumpAnti.

Đọc thêm [Tủ đồ, kho xe và menu Mod thử nghiệm](OWNERSHIP.md) để kiểm tra quyền sở hữu và sao lưu trước khi chuyển bản.

## Chạy thử trên máy cá nhân

Dùng Node.js 24, chạy từ thư mục gốc của repo. Lệnh bên dưới chỉ nghe trên loopback và dùng SQLite trong bộ nhớ. Mỗi lần chạy tạo khóa phiên mới. Mã vào cửa bên dưới chỉ dành cho máy thử.

```sh
npm ci
npm test
npm run build:vm
export BAY_ORIGIN=http://127.0.0.1:3210
export BAY_PORT=3210
export BAY_INVITE=LOCALTEST1234
export BAY_SECRET="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
export BAY_DATABASE=:memory:
export BAY_MOVEMENT=enforce
export BAY_GUARD_LAB=1
node dist/vm/server/vm.js
```

Truy cập `http://127.0.0.1:3210`. Khi mở nhiều cửa sổ để thử tương tác, dùng các hồ sơ trình duyệt khác nhau để mỗi người có cookie riêng.

| Cấu hình | Tác dụng sau khi khởi động lại tiến trình |
| --- | --- |
| `BAY_MOVEMENT=monitor` | Mặc định của lệnh chạy VM. Ghi log di chuyển thông thường. Mua xe và lái xe vẫn cần xác nhận vị trí và quyền. |
| `BAY_MOVEMENT=enforce` | Kiểm tra trước khi ghi trạng thái, chặn bước sai, trả hiệu chỉnh riêng và kiểm tra tương tác. |
| `BAY_MOVEMENT=off` | Tắt xác thực di chuyển. Máy chủ sẽ từ chối mua và lái xe vì không có vị trí đã duyệt. |
| `BAY_MOVEMENT_DISABLED=speed,fly` | Ví dụ tắt hai lớp trong khi thử. Các tên hợp lệ là `teleport`, `speed`, `fly`, `collision`, `interaction`. Xóa biến để bật lại toàn bộ. |

Khi dùng trực tiếp hàm `bayServer` trong kiểm thử, truyền `movement: { mode: 'enforce' }`. Hàm thư viện giữ mặc định `off` để tương thích với các bộ thử cũ. Sai tên lớp hoặc chế độ sẽ báo lỗi khi khởi động. Các lớp có thể cùng chặn một bước. Tắt kiểm tra vận tốc vẫn giữ điều kiện sở hữu xe, phiên bản giao thức, vùng hợp lệ và khoảng cách tối đa của lớp dịch chuyển.

**Quay lui**. Chuyển sang `monitor` nếu cần thu mẫu, hoặc `off` để tắt, rồi khởi động lại tiến trình thử. Nếu cần quay lui toàn bộ, chạy lại gói client và server cùng phiên bản tại commit gốc đã nêu. Không có thay đổi lược đồ SQLite. Việc khởi động lại làm ngắt các socket và xóa lịch sử di chuyển trong RAM.

## Luồng quyết định

1. Máy chủ đặt ô xuất phát bằng `/api/arrival`. Gói đầu tiên được so với ô đã giữ hoặc ô mặc định. Khóa lịch sử gồm định danh từ cookie và tab. Lịch sử của tab vừa mất kết nối được giữ tối đa 180 giây, có giới hạn số bản ghi rời phòng. Một tab mới phải xuất phát lại ở ô do máy chủ cấp.
2. `server/live.js` dùng chung bộ kiểm tra cho WebSocket và HTTP `pulse`. Số thứ tự và phiên thức/ngủ chỉ dùng để loại gói cũ. Đồng hồ đơn điệu của máy chủ quyết định thời gian di chuyển. Mỗi bước tính tối đa 650 ms, sai số vận tốc dư tối đa 270 ms. Với các gói WebSocket đến dồn, máy chủ chia khoảng thời gian thực đã trôi qua cho các mẫu liên tiếp. Phần chưa dùng giới hạn ở 1.100 ms, mỗi bước chỉ được lấy thêm tối đa 135 ms từ phần đó để di chuyển. Khi đổi sang HTTP, ngủ hoặc mất liên lạc hơn 1,5 giây, phần dư này bị hủy. Đứng yên, đổi trạng thái hoặc treo tab không tạo quỹ thời gian vô hạn.
3. `server/movement.js` kiểm tra cửa, thang máy, lộ trình tự đi, xe, chuyển tiếp bờ và quỹ đạo dọc. Tốc độ, gia tốc, độ cao, trạng thái chạy và mặt đất được suy ra từ các mẫu đã duyệt. Động tác lên xe cần vị trí hợp lệ, chỗ đỗ, diện tích xe và quyền sở hữu từ sổ giao dịch. Mỗi lần đi trừ quãng đường thực trên mặt phẳng ngang khỏi phần thời gian được phép. Cách tính này cộng dồn cả khi liên tục đổi hướng.
4. `server/sweep.js` quét đoạn thẳng trên các khối va chạm đã mở rộng theo kích thước nhân vật. Thị trấn dùng lưới 6 m, giao đoạn với hộp và elip. Casino, gara và các điểm cắm trại dùng phép chiếu trên đoạn và đĩa va chạm. Với địa hình, mặt nước và thân xe xoay, khoảng cách lấy mẫu tối đa 6,25 cm, kể cả quãng đường do quay xe. Biên trượt nhỏ giúp tránh mắc ở tiếp tuyến. Vite và máy chủ tính cùng dấu phiên bản từ các tệp trong `server/collision-version.js`. Khi thay dữ liệu va chạm cần build lại trọn gói VM.
5. Chỉ bước hợp lệ mới được đưa vào bản tin cho người khác trong chế độ thực thi. Với xe, bơi, câu cá và hoạt cảnh cửa, máy chủ tiếp tục theo dõi điểm vật lý trong khi giữ cách hiển thị riêng của bản gốc. Tọa độ trận chơi nội bộ được cách ly. Chỉ cửa đã xác nhận mới mở quyền chọn chế độ khác và trả nhân vật về lối ra tương ứng.
6. `/api/cafe` lấy vị trí đã duyệt, kiểm tra tầng và khoảng cách đến đúng bàn. Lệnh chơi tại bàn đối chiếu ghế trong dữ liệu phòng. Phiên đang ngủ được duy trì ghế qua đồng bộ thụ động. Máy chủ kiểm tra loa và đúng bục bán xe trên vị trí còn mới. Gói bị từ chối khóa các tương tác này cho tới khi nhận lại vị trí hợp lệ.
7. Client dự đoán ngay. Các sai lệch nhỏ trên mặt phẳng được đưa về trong 135 ms. Sai lệch lớn hơn 1,9 m, xe và trục cao được đưa về trực tiếp để tránh diễn lại đoạn xuyên vật thể. Nếu chuyển cảnh thất bại, máy chủ chỉ cho khôi phục về điểm xuất phát đã cấp, có thời gian chờ.

## Ngưỡng cần theo dõi

| Trạng thái | Đơn vị thế giới mỗi giây |
| --- | --- |
| Đi bộ, chạy trong thị trấn | Mốc đi bộ 6,4, trần chạy 9. Game cho phép chạy liên tục. |
| Đường tự đi | Tối đa 13,5 khi tiến tới điểm đích hợp lệ trên đường thông. |
| Trong nhà | 9, riêng tuyến đi ra cửa do máy chủ tính cho phép tới 12. |
| Hồ cắm trại | 9,25 trên bờ, 5,92 khi bơi sâu. |
| Bơi ở thị trấn | 7, kiểm tra lối xuống nước và lên bờ riêng. |
| Xe | Tiến tối đa 21, lùi 5,4. Gia tốc 10,5 với Dream và 11,5 với các xe còn lại. |

Gia tốc trọng trường là 23 ở thị trấn và trong nhà, 21 ở hồ. Trần quỹ đạo cho phép cả cú lộn vòng trong chuỗi đòn. Máy chủ kết thúc quỹ đạo quá hạn ngay cả khi client ngừng gửi mẫu ở đỉnh. Những lực tác động chỉ có trong trận nội bộ không cấp quyền di chuyển đặc biệt ở sảnh.

Log JSON có `event=movement`, thời gian UTC, số phiên tạm, lớp, lý do, vị trí hợp lệ, vị trí yêu cầu nếu có, số lỗi liên tiếp, điểm giảm theo thời gian và thông số theo tình huống. Các bản ghi lặp được gộp. Một cụm gói lỗi vẫn bị chặn từng gói. Khi tính điểm cảnh báo, các lần vi phạm rõ ràng phải cách nhau ít nhất 60 ms đối với dịch chuyển và 150 ms đối với các lớp khác. Client bỏ qua các phản hồi hiệu chỉnh của gói đã gửi trước lần chỉnh vừa áp dụng, trừ quyết định mới về hết hạn hoặc khôi phục cảnh. Máy chủ chỉ gửi cảnh báo trong chế độ thực thi khi có ít nhất bốn lỗi rõ liên tiếp, điểm từ 10, cách lần cảnh báo trước ít nhất 10 giây. Không tự khóa tài khoản hoặc ngắt kết nối vì điểm di chuyển. Cơ chế ngắt kết nối cũ cho sai giao thức, quá tải hoặc hết hạn vẫn còn.

## Kiểm tra lỗi nhận diện nhầm trên BumpAnti

`node --test tests/movement*.test.js tests/sleep.test.js` chạy các tình huống di chuyển và xử lý gói tin. Trong `tests/movement-bursts.test.js`, mô phỏng 90 Hz tạo mẫu ở các thời điểm khác nhau. Mạng giả lập giữ đến 13 mẫu rồi giao liên tiếp, cách nhau 0,04 ms.

- Kiểm tra đi bộ, chạy khi bật điệu nhảy, giữ nút nhảy, bấm nhảy từng lần và nhảy đứng yên. Máy chủ chỉ suy ra lần chạm đất bị bỏ lỡ khi quỹ đạo đi xuống và thời gian cho phép nhân vật chạm mặt đất thực, lấy đà rồi bật lên. Độ cao ban đầu của lần nhảy mới lấy từ địa hình.
- Kiểm tra tăng ga, chuyển hướng, phanh, lùi và xuống xe. Quét toàn bộ đường đi của thân xe, kể cả cung cua. Chỉ mẫu bánh xe nội suy có biên trượt 3,5 cm. Hai đầu đoạn giữ nguyên kích thước va chạm của game.
- Kiểm tra cụm gói không tạo thêm thời gian di chuyển, không làm sai điểm cảnh báo và vẫn phát hiện vượt tốc độ kéo dài. Thử phản hồi cũ khi đang hiệu chỉnh, độ cao vẫn tiếp tục theo vật lý.
- Đo lại sau khi sửa bằng `node tools/bench-movement.mjs` trên loopback với 40 phiên. Mỗi lượt gửi 7.360 mẫu, cả hai lượt đều không có lỗi. Độ trễ p95 khi tắt là 63,77 ms và khi bật là 62,66 ms. CPU máy chủ lần lượt 6,34% và 6,92% của một lõi. RSS cuối lượt lần lượt 69 và 77,36 MiB. Đây là hai lượt ngắn, chưa đủ để kết luận độ trễ đã giảm.

## Tái lập kiểm thử

```sh
node --test tests/movement*.test.js
npm run build:vm
node tools/bench-movement.mjs
node tools/bench-movement.mjs --browser
```

Hai phép đo dùng cổng loopback 35871, chạy lần lượt. Lệnh đầu đo riêng tiến trình VM với 40 tài khoản và một tiến trình tạo tải WebSocket khoảng 15 Hz. Dùng 1,5 giây làm nóng và 12 giây đo. Độ trễ được lấy từ lúc gửi đến lúc một phiên khác thấy mẫu đó trong bản tin gộp, gồm cả thời gian chờ lần phát tiếp theo. CPU 100% tương ứng một lõi. RSS là bộ nhớ thường trú ở cuối lần đo.

Tùy chọn `--browser` thay một phiên bằng Chromium chạy WebGL thật qua SwiftShader, cần Python Playwright và `/usr/bin/chromium`. Đo `requestAnimationFrame` trong thị trấn trên hai cỡ màn hình. Không suy ra FPS trên máy có GPU hoặc iPhone từ các số này.

## Các tình huống đã thử

| Nhóm | Đã chặn khi bật thực thi | Trường hợp hợp lệ đã qua |
| --- | --- | --- |
| Điểm xuất phát và cửa | Nhảy đến loa, tự khai tầng VIP, đổi map từ xa, dùng phiên nối lại để đổi vị trí, gửi phiên bản map cũ | Spawn lại đúng ô đã cấp, ra vào phòng, đi thang máy, chọn chế độ qua cửa và trở lại |
| Vận tốc | Tăng tốc dần với bước nhỏ xen kẽ, dùng cờ chạy và đồng hồ giả, lấy thời gian treo tab để đi xa | Đi bộ, chạy, tự đi đến toàn bộ lối vào, gói dồn sau 300 ms, gián đoạn và nối lại |
| Độ cao | Bay lên đột ngột, giữ nguyên độ cao, nhảy lại giữa quỹ đạo, khai mặt sàn giả, đi xuyên xuống dưới cầu | Nhảy rồi đáp, bơi, lên và xuống bờ, hồ sâu, đi theo độ dốc trên cầu, tạm ngưng khi đang nhảy |
| Xe | Xe chưa sở hữu, thay loại xe đang lái, quay ô tô tại chỗ, tăng tốc quá mức, tự đặt chỗ đỗ | Chín mẫu xe chạy theo mô phỏng 90 Hz, tăng ga, rẽ, phanh, xuống xe giữa hai mẫu, mua và sử dụng xe đã mua |
| Va chạm | Cắt ngang vật cản khi cả hai đầu đoạn đều trống, vượt tường biên, đi chéo qua góc, xuyên bàn và bục | Đi qua lối trống giữa bàn, đi vòng đến cửa, bơi dưới nhịp cầu |
| Tương tác | Dùng tọa độ HTTP khác với vị trí đã duyệt, vào bàn khác tầng hoặc ngoài tầm, thao tác ván bài sau khi rời vị trí, chọn loa và mua xe từ xa | Đổi nhạc đúng phạm vi, vào đúng bàn, đúng bục xe, duy trì vị trí qua chuyển tab |

Các kiểm thử tự động mô phỏng trạng thái với đồng hồ kiểm soát được và gọi trực tiếp VM cục bộ bằng các phiên đã đăng nhập. Đường đi xe, nhảy xuống nước và tự tìm đường dùng mã mô phỏng hiện có của game.

## Giới hạn đã biết

- Máy chủ quyết định mẫu nào được công nhận trong thế giới chung. Chưa chạy lại toàn bộ mô phỏng vật lý từ đầu vào. Các thay đổi vẫn nằm trong biên cho phép, đường đi vòng giữa hai mẫu có cùng điểm đầu và cuối, hoặc tự động hóa thao tác hợp lệ có thể không phân biệt được.
- Chưa xác thực vật lý trận đấu mô phỏng riêng trên từng máy. Nếu bổ sung lực đẩy giữa người chơi online, cần cấp xung lực từ kết quả phía máy chủ.
- Vùng tiếp giáp cầu, mép bờ, va chạm khi quay xe và mạng ngắt trên 650 ms vẫn có thể cần hiệu chỉnh. Kiểm thử chuyển nền dùng mô phỏng sự kiện và đồng hồ, chưa chạy Safari trên iPhone thật.
- Bộ nhớ xác thực thuộc một tiến trình VM. Nếu chạy nhiều bản sao, cần ghim cả socket và HTTP của một phiên vào cùng tiến trình hoặc chia sẻ bộ nhớ trạng thái.

## Kết quả đo cục bộ

Node.js 24.22.3, VM dùng cơ sở dữ liệu trong bộ nhớ. Mỗi lượt có 40 tài khoản tạm đã xác thực. Mỗi phiên gửi mẫu cách 65 ms, máy chủ phát thay đổi mỗi 67 ms. Các bản tin có thể gộp nhiều mẫu trong một nhịp. Đây là phép đo ngắn trên loopback, không đại diện cho độ trễ Internet.

| Chỉ số trong 12 giây | Tắt | Thực thi |
| --- | ---: | ---: |
| Số phiên đồng thời | 40 | 40 |
| Mẫu gửi | 7.360 | 7.320 |
| Gói hiệu chỉnh trên các đường đi hợp lệ | 0 | 0 |
| Độ trễ trung vị | 32,73 ms | 33,49 ms |
| Độ trễ p95 | 62,38 ms | 63,28 ms |
| CPU tiến trình máy chủ | 7,01% | 8,58% |
| RSS cuối phép đo | 68,08 MiB | 73,60 MiB |
| RSS cao nhất | 71,13 MiB | 73,60 MiB |

Trong kiểm tra riêng bằng `dist/vm/tools/check-vm.mjs` ở chế độ thực thi, 40 phiên đều thấy đủ 39 người còn lại. Trung bình mỗi phiên nhận 14,7 bản tin trạng thái mỗi giây, khoảng cách p95 giữa hai bản tin là 68,9 ms. Không ghi nhận lỗi trong 3.600 lần gửi.

Kiểm thử ván bài cũ dùng 7 phiên để xác nhận luật và quyền riêng tư của bài. Bộ thử VM mới kiểm tra riêng việc chặn yêu cầu giả qua HTTP, WebSocket, loa, bàn và quyền sở hữu xe bằng SQLite khi thực thi.

### FPS trong Chromium

Đo riêng với 39 phiên mô phỏng và một cửa sổ game. Toàn bộ đồ họa WebGL do SwiftShader xử lý trên CPU. Hai lượt đều chậm dưới 1 FPS.

| Cỡ cửa sổ | Lượt đầu tắt → bật, 18 khung | Kiểm tra lại tắt → bật, 6 khung |
| --- | ---: | ---: |
| Dọc 390 × 844 | 0,30 → 0,23 | 0,30 → 0,31 |
| Ngang 844 × 390 | 0,15 → 0,14 | 0,16 → 0,17 |

Lượt đầu phát hiện trình duyệt dùng vị trí mặc định khi quá trình nạp ban đầu kéo dài. Đã bổ sung thử lại yêu cầu lấy ô và cơ chế gửi lại ô đã cấp, tránh ghi lỗi oan. Lượt kiểm tra lại dùng `BAY_BENCH_FRAMES=6 node tools/bench-movement.mjs --browser`, theo dõi cả phản hồi hiệu chỉnh trong WebSocket của Chromium. Đủ 40 phiên, không gặp lỗi trang hay gói hiệu chỉnh. Chênh lệch hai lượt và số khung nhỏ chưa đủ để kết luận về FPS thiết bị thật.

Ca thay đổi cuối cùng liên quan đến việc xuống xe giữa hai gói tin được kiểm tra riêng bằng mô phỏng xe 90 Hz. Phép đo tải trên đường đi bộ không bao gồm tình huống đó.

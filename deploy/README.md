# Máy chủ Bump Bay V10

Bản VM chạy game, Bumbook, tin nhắn, nhà xe, phòng Casino và kết nối người chơi trên cùng một tên miền HTTPS. Dùng một tiến trình Node cho mỗi thị trấn. Trạng thái di chuyển trong bộ nhớ chỉ dùng chung trong tiến trình đó.

## Người chơi

Mở trang chủ rồi nhập mã mời do chủ máy cung cấp. Có thể gửi trực tiếp đường dẫn dạng `https://TEN-MIEN/#invite=MA-MOI` cho người được mời. Chỉ chia sẻ mã chơi với nhóm thử nghiệm.

Máy cấp một hồ sơ riêng qua cookie có chữ ký, thời hạn 90 ngày. Xóa cookie, đổi trình duyệt hoặc hết hạn phiên sẽ làm mất quyền truy cập vào hồ sơ cũ. Hệ thống này chưa hỗ trợ khôi phục tài khoản. Máy chủ mới dùng dữ liệu riêng, chưa nhập dữ liệu từ Site cũ. Tùy chọn và các mục game lưu trong trình duyệt vẫn phụ thuộc vào trình duyệt đó.

## Bảng tên và mã mời Admin

- **Chọn thú → Bảng tên** hoặc **Cài đặt → Khung tên và danh hiệu** cho phép xem trước và áp dụng. Tên lấy từ hồ sơ Bumbook. Mặc định là **Mới** và viền **Sóng ngọc**. VIP, Lão luyện và cả năm khung đều có thể thử tự do.
- Mã riêng `BAY_ADMIN_INVITE` dùng ở màn nhập mã khi vào game. Với phiên hiện có, chọn **Admin**, nhập mã rồi bấm **Mở khóa và áp dụng** để giữ hồ sơ. Mã này dùng được nhiều lần. Ai giữ mã cũng có thể mở khóa danh hiệu cho hồ sơ của họ. Chỉ trao riêng cho người được chọn. Không đưa mã vào đường dẫn, ảnh hay Git.
- Mã chỉ mở danh hiệu. Nó không cấp quyền điều hành máy chủ. Máy chủ kiểm tra hồ sơ khi lưu và khi phát khung tên. Người chơi khác không nhận mã.
- Khi cài mới, `deploy/install.sh` tự tạo mã. Với máy đã có cấu hình, thêm biến `BAY_ADMIN_INVITE` trong `/etc/bump-bay/server.env` bằng `sudoedit` rồi chạy `sudo systemctl restart bump-bay`. Dùng 16–64 chữ cái Latin và chữ số ngẫu nhiên, khác mã mời thường, chẳng hạn kết quả của `openssl rand -hex 12`. Nếu không đặt biến này, không ai có thể đeo Admin. Đổi mã rồi khởi động lại để thu hồi **toàn bộ** lượt mở khóa Admin cũ. Người được phép cần nhập lại mã mới. Không đổi `BAY_SECRET` để làm việc này.

## Chức năng trực tuyến

- Tối đa 40 kết nối cùng lúc. Biểu tượng cạnh loa hiển thị số hồ sơ trực tuyến trong toàn game, bao gồm người xem. Nhiều tab của cùng một hồ sơ chỉ tính một lần.
- Khi chuyển tab hoặc đưa trình duyệt xuống nền, người cùng khu vực thấy thú khép mắt, gật gù và có chữ **Zzzzz** bay lên mỗi giây. Thú đứng tại chỗ hoặc giữ tư thế ngồi nếu đang ở bàn. Nhạc nhảy và thao tác đấm dừng phát cho người xung quanh. Quay lại tab để thức dậy.
- Tab nền gửi tín hiệu khoảng 25 giây một lần khi trình duyệt còn cho chạy. Máy chủ ngừng gửi các khung chuyển động cho tab đó và giữ chỗ tối đa 3 phút từ tín hiệu cuối. Phản hồi WebSocket tự động của trình duyệt không gia hạn chỗ. Tab bị đóng băng quá lâu sẽ cần kết nối lại khi mở. Nếu trình duyệt báo đã đóng hẳn trang, máy chủ nhả chỗ ngay.
- Đồng hồ ván bài và thời hạn giữ ghế của Casino vẫn áp dụng khi ngủ. Nếu mất liên lạc với bàn quá 45 giây, người chơi có thể mất ghế trước khi bị ngắt khỏi thị trấn.
- Mỗi máy nhận thông tin của tất cả người chơi cùng khu vực. Ở thị trấn và trại, camera và sương mù quyết định phạm vi hiển thị. Đứng sát nhau vẫn thấy nhau. Bộ xương ở xa giảm tần số cập nhật biến dạng nhưng vị trí vẫn di chuyển theo từng khung hình.
- WebSocket gửi các thay đổi ở tần số tối đa khoảng 15 lần mỗi giây. Trong Casino, thông tin di chuyển được nội suy riêng theo từng tầng. HTTP dự phòng cũng nội suy các mẫu theo thời điểm máy chủ. Kênh chuyển động chỉ truyền tư thế công khai, không chứa bài trên tay hay lệnh của bàn chơi.
- Các máy trao đổi vị trí, hướng, ngoại hình, tư thế điện thoại, chạy, nhảy, nhảy múa và động tác đấm. Một số hoạt động riêng như lái xe, bơi hoặc câu cá tạm dừng hiển thị với người khác.
- Máy chủ lưu tin nhắn, bài đăng, giao dịch xe và trạng thái bàn Casino bằng SQLite. Va chạm, sát thương và phần lớn minigame vẫn do từng máy xử lý. Kết quả vật lý giữa các máy có thể khác nhau.

## Loa Vịnh Bông

Loa đứng đặt cạnh Đài Cá Voi, quay mặt về phía sông. Chạm loa hoặc chọn **Khám phá → Loa Vịnh Bông** để đi đến phía trước loa. Người đứng gần có thể đổi bài cho cả thị trấn. Máy chủ lưu tên bài và mốc bắt đầu trong bảng `bay_radio`. Trạm mặc định phát **Christmas remix**. Việc mở lại trang, tắt tiếng và chuyển khu vực đều giữ nhịp phát chung. Lần đầu trình duyệt có thể yêu cầu chạm vào game để bật tiếng.

Trang game sau đăng nhập nhận sẵn tên bài và mốc giờ máy chủ. Nhạc nền chạy trực tiếp qua trình phát của trình duyệt ở tốc độ 1×. Game tự thử phát ngay khi mở trang. Nếu trình duyệt chặn tự phát có tiếng, thao tác chơi đầu tiên kích hoạt âm thanh. Màn hình chờ không yêu cầu bấm nút riêng. Lựa chọn tắt âm thanh đã lưu vẫn được giữ khi tải lại. Khi tắt tiếng hoặc ẩn tab, game ngắt tiếng ngay và giữ luồng phát tối đa 8 giây để có thể tiếp tục nhanh nếu trình duyệt cho phép. Lúc trở lại, game tính vị trí dựa trên thời gian đã trôi qua rồi đối chiếu lại với máy chủ. Chỉ tua khi vào nghe, đổi bài, trở lại hoặc có sai lệch kéo dài.

Để trở lại nhanh sau khi điện thoại ngủ lâu, game chuẩn bị một bản nén của bài đang phát sau khi nhạc đã chạy ổn định. Trình duyệt có thể tải thêm khoảng 30–41 MiB ở lần đầu nếu chưa có bản trong bộ nhớ đệm. Tệp được lưu đệm riêng theo kích thước và thời điểm cập nhật trên máy chủ. Đổi bài sẽ hủy lượt tải trước và giải phóng bản trong bộ nhớ của trang. Game bỏ qua bước này khi trình duyệt báo tiết kiệm dữ liệu hoặc mạng 2G. Khi chưa có đủ tệp hoặc trình duyệt chặn phát từ bộ nhớ, game tiếp tục dùng luồng trực tuyến.

Game chuẩn bị sẵn đoạn nhạc nhảy ngắn khi bật âm thanh. Âm thanh bắt đầu cùng động tác, kể cả khi trạm nhạc bị gián đoạn. Nếu trình duyệt không chạy được Web Audio, nhân vật trên máy có trình phát dự phòng riêng.

Nhạc nhảy xuất phát từ nhân vật trong cùng khu vực. Âm lượng giữ nguyên trong 2,5 m đầu, giảm dần và tắt ở 21 m. Mỗi máy trộn tối đa ba nguồn, ưu tiên người chơi trên máy và các nguồn nghe rõ nhất. Nhạc nền vẫn chạy theo đồng hồ chung và giảm âm lượng khi có nhạc nhảy trên các trình duyệt cho phép điều chỉnh âm lượng riêng.

Nhạc thuộc thư mục AudioGame của chủ máy và nằm ngoài Git. Trên máy dựng mới, chạy lệnh dưới đây ở thư mục gốc với FFmpeg. Đặt ba tệp `01.mov`, `08_128k.m4a` và `128k.m4a` trong cùng thư mục nguồn. Giữ `public/radio/` trên máy dựng cho các lần đóng gói sau. Hai bài có mức âm lượng tích hợp mục tiêu −25,5 LUFS. Điệu nhảy dùng nguyên luồng âm thanh trong video. Hai tệp nhỏ `*.levels.bin` lưu mức âm trầm theo thời gian để điều khiển đèn loa. Nếu thiếu các tệp này, đèn vẫn chạy theo nhịp mặc định. Tệp hiệu ứng bàn bài nằm ở `public/sound/cards.wav`.

```sh
bash tools/prepare-radio.sh /duong-dan/AudioGame
```

## Chuyển khu vực

Khi đi qua cửa Trại Hồ Thông hoặc Casino Vịnh Bông, game hiện màn chờ riêng rồi mới tải dữ liệu bên trong. Phần trăm tính theo dung lượng nhận được và các bước giải nén, dựng cảnh, chuẩn bị vật liệu và vẽ khung hình đầu. Nếu phản hồi thiếu thông tin dung lượng, thanh tiến trình cập nhật theo từng bước. Khi tải thất bại, người chơi có thể thử lại hoặc về thị trấn.

Giữ các tệp `assets/scene-worker-*.js` cùng bản build khi triển khai. Worker xử lý các mô hình và địa hình ngoài luồng vẽ. Khi quay lại trong cùng phiên, game dùng lại cảnh đã chuẩn bị.

## Đóng gói

Dùng Node.js 24 trở lên có `node:sqlite` và npm ở thư mục gốc dự án. Bản chạy trên VM được kiểm tra với Node 26.

```sh
npm ci
npm test
for track in christmas chill dance; do test -s "public/radio/$track.m4a" || exit 1; done
npm run build:vm
release=bay-$(git rev-parse --short HEAD)
tar -C dist/vm -czf "/tmp/$release.tar.gz" .
sha256sum "/tmp/$release.tar.gz"
```

Chuyển đúng gói đã tạo đến `/home/ubuntu/` và tệp `deploy/install.sh` đến máy Ubuntu có systemd và `/usr/local/bin/node`. Chỉ dùng gói và tập lệnh do chủ máy kiểm soát. Tên phiên bản phải mới. Truyền tên miền, tên phiên bản và chuỗi SHA-256 đã tính vào lệnh cài đặt trên VM.

```sh
sudo bash install.sh "$domain" "$release" "$digest"
systemctl status bump-bay --no-pager
curl -fsS http://127.0.0.1:3210/healthz
curl -fsS "https://$domain/healthz"
```

Freestyle kết thúc TLS tại cổng vào và chuyển HTTP cùng WebSocket đến cổng 3210. Chỉ cấu hình định tuyến HTTPS cho cổng game. Cài đặt cập nhật liên kết `/opt/bump-bay/current`, giữ các phiên bản trong `/opt/bump-bay/releases` và thử khôi phục phiên bản chạy trước nếu kiểm tra sức khỏe thất bại. Sau khi xác nhận chạy tốt có thể xóa gói tải lên.

## Vận hành

- Dịch vụ `bump-bay.service` tự chạy khi VM khởi động và tự khởi động lại nếu tiến trình lỗi. Xem nhật ký bằng `sudo journalctl -u bump-bay -n 60 --no-pager`. Xem dung lượng bằng `df -h /var/lib/bump-bay`. Ảnh và video sử dụng ổ đĩa của VM.
- `/etc/bump-bay/server.env` chỉ dành cho quản trị. Xem riêng mã mời bằng `sudo grep '^BAY_INVITE=' /etc/bump-bay/server.env`. Đổi riêng mã này bằng `sudoedit` và khởi động lại dịch vụ để chặn đăng nhập mới bằng mã cũ. Phiên đã cấp vẫn có hiệu lực. Giữ kín `BAY_SECRET`. Thay khóa đó sẽ vô hiệu hóa tất cả cookie hiện hành.
- Tệp dữ liệu nằm ở `/var/lib/bump-bay/game.sqlite`. Dùng SQLite Online Backup hoặc lệnh `.backup` của SQLite để tạo bản sao nhất quán khi hệ thống đang chạy. Cần lưu an toàn cả khóa phiên và cơ sở dữ liệu nếu chuyển máy. Chưa cấu hình sao lưu ngoài VM.
- Chạy `npm run test:vm` để thử API và khôi phục dữ liệu trên cơ sở dữ liệu tạm. Đo kết nối nội bộ lúc máy chưa có người chơi bằng lệnh dưới. Công cụ sẽ dùng cả 40 chỗ trong thời gian thử. Khoảng cách thời gian giữa các bản tin phản ánh nhịp máy chủ, độc lập với FPS và ping của điện thoại.

```sh
cd /opt/bump-bay/current
sudo /usr/local/bin/node --env-file=/etc/bump-bay/server.env tools/check-vm.mjs 25
```

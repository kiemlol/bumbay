# Máy chủ Bump Bay V10

Bản VM chạy game, Bumbook, tin nhắn, nhà xe, phòng Casino và kết nối người chơi trên cùng một tên miền HTTPS. Dùng một tiến trình Node cho mỗi thị trấn. Trạng thái di chuyển trong bộ nhớ chỉ dùng chung trong tiến trình đó.

## Người chơi

Mở trang chủ rồi nhập mã mời do chủ máy cung cấp. Có thể gửi trực tiếp đường dẫn dạng `https://TEN-MIEN/#invite=MA-MOI` cho người được mời. Chỉ chia sẻ mã chơi với nhóm thử nghiệm.

Máy cấp một hồ sơ riêng qua cookie có chữ ký, thời hạn 90 ngày. Xóa cookie, đổi trình duyệt hoặc hết hạn phiên sẽ làm mất quyền truy cập vào hồ sơ cũ. Hệ thống này chưa hỗ trợ khôi phục tài khoản. Máy chủ mới dùng dữ liệu riêng, chưa nhập dữ liệu từ Site cũ. Tùy chọn và các mục game lưu trong trình duyệt vẫn phụ thuộc vào trình duyệt đó.

## Chức năng trực tuyến

- Tối đa 40 kết nối hiện diện chung cho thị trấn và khu cắm trại. WebSocket cùng miền cập nhật ở tần số tối đa khoảng 15 lần mỗi giây và dùng HTTP dự phòng. Mỗi máy chỉ dựng tối đa 5 người gần nhất cùng khu trong bán kính 32 đơn vị khi đi lại. Không gửi nội dung riêng trên kênh này.
- Các máy trao đổi vị trí, hướng, ngoại hình, tư thế điện thoại, chạy, nhảy và động tác đấm. Một số hoạt động riêng như lái xe, bơi hoặc câu cá tạm dừng hiển thị với người khác.
- Máy chủ lưu tin nhắn, bài đăng, giao dịch xe và trạng thái bàn Casino bằng SQLite. Va chạm, sát thương và phần lớn minigame vẫn do từng máy xử lý. Kết quả vật lý giữa các máy có thể khác nhau.

## Đóng gói

Dùng Node.js 24 trở lên có `node:sqlite` và npm ở thư mục gốc dự án. Bản chạy trên VM được kiểm tra với Node 26.

```sh
npm ci
npm test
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

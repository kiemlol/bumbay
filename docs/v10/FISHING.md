# BumpAnti · Câu cá và Sổ cá online

Nhánh `experiment/v10-movement-guard`, bản trước khi thêm câu cá `0e422f2`. Chỉ chạy trên [BumpAnti](https://bumpanti.style.dev/), VM `vm-db00e0da0c234bddaa56cb7e3c226a00`, dịch vụ `bumpanti.service`. Dùng chung tài khoản và SQLite hiện tại của BumpAnti. Không cần tạo máy chủ hay tài khoản mới cho người đang thử.

## Thử trong game

1. Mở **Túi đồ → Cần câu**, cầm một trong bốn cần miễn phí. Đi tới bờ sông, cảng, bờ biển hoặc vào **Trại Hồ Thông → Khám phá → Bến gỗ**. Có thể bơi ra đảo rồi lên bờ.
2. Giữ nút câu hoặc J, ngắm, nhả để ném rồi đợi dấu cá cắn. Xen kẽ giữ và nhả để tránh đứt hoặc chùng dây. Thử **Câu tiếp**, **Khoe**, mở **Cá đã câu** rồi tải lại cùng tài khoản.
3. Vào **Cài đặt → Mod thử nghiệm → Câu cá**. Bốn phép thử cho cá khổng lồ, ép cá hiếm, thu tức thì và sửa Sổ cá chạy qua bộ kiểm tra định dạng lệnh thật. Không tạo lượt câu, cấp vật phẩm hay thay đổi tài khoản. Để kiểm tra vật lý và kết nối, chạy các bộ test bên dưới.

## Quyền quyết định

- `server/live.js` xử lý lệnh riêng trên WebSocket đã đăng nhập, đúng Origin, đúng kết nối của tab và còn hạn. `server/fishing.js` chỉ dùng tọa độ vật lý được `movementGuard` duyệt. Bóng nhân vật có thể bị ẩn khi câu. Trạng thái ẩn không thay cho vị trí vật lý. Giữ `BAY_MOVEMENT=enforce` với đầy đủ lớp kiểm tra. Khi tắt hẳn bộ di chuyển, không có vị trí được xác thực để mở lượt.
- Mỗi tài khoản có tối đa một lượt. `aim` chọn ID cần có quyền, `cast` gửi độ lệch hướng trong phạm vi ngắm, `pull` và `ease` gửi cạnh nhấn và thả, `cancel` thu cần. Số thứ tự lượt trên cùng socket cho phép nhả nhanh trước khi nhận xác nhận. Mỗi lần thu hoặc nhả dây cần mã phiên ngẫu nhiên 128 bit do server cấp cùng số thứ tự tăng. Thời lượng, lực, cờ hoàn tất, điều kiện nước và thông số cá không thuộc giao thức đầu vào.
- Server chạy lại `Angler` theo thời gian đơn điệu, bước 1/90 giây, tính tới trước mỗi thao tác. Không có lệnh thì cá vẫn vùng và dây vẫn căng hoặc chùng. Có thêm 320 ms để giật lúc cá cắn. Thao tác giữ hoặc nhả đến trễ của lượt vừa đóng được bỏ qua nếu đúng phiên và thứ tự. Máy chủ gửi thay đổi trạng thái, mẫu gợn nước lúc gần cắn và mẫu kéo khoảng 7–8 lần/giây. Client nội suy quỹ đạo, hiển thị đồng hồ lực, điều khiển hoạt ảnh, camera và cảnh khoe cá.
- `src/camp/lake.js`, `geography.js` và `src/waterfront.js` giữ bảng 11 loài, tầm cần, xác suất theo vùng, hệ số thời tiết, trọng lượng và đường thu dây. Nguồn ngẫu nhiên online dùng `node:crypto` phía server. Chỉ sau khi ghi cá thành công mới trả mẫu cá và kỷ lục. Sổ cá và dữ liệu kéo dây không gửi cho người chơi khác.
- Tại hồ, thời gian tính từ khi máy chủ xác nhận vào trại. Mỗi 45 giây đổi buổi, 67 giây đổi thời tiết. Thị trấn dùng chu kỳ tự động 480 giây tính từ lúc vào thế giới và mùa tuyết mặc định. Cài đặt giờ, tuyết trên thiết bị chỉ thay đổi cảnh hiển thị. Khi thả mồi, nhãn trên màn câu báo điều kiện mà máy chủ đã dùng.
- Rời chỗ, đổi khu, thu cần, chuyển nền, đóng kết nối, thiếu vị trí mới quá 8 giây, ngắm quá 30 giây hoặc lượt kéo dài quá 120 giây đều kết thúc lượt dở. Câu online cần WebSocket. Khi kết nối lại, Sổ cá đồng bộ các dòng đã ghi, kể cả khi phản hồi cuối bị mất. Bản HTML offline tiếp tục dùng luật và dữ liệu trên thiết bị.
- Nhật ký `journalctl -u bumpanti --since '15 minutes ago'` có sự kiện `fishing`, giờ UTC, tiền tố tài khoản và lý do. Giới hạn một log mỗi giây mỗi tài khoản. Không tự động ban. Cơ chế này không phát hiện công cụ tự bấm với thời điểm hợp lệ, không ngăn một bản client đã sửa tự vẽ số giả trên máy của nó.

## Dữ liệu, cập nhật và khôi phục

`drizzle/0003_fishing.sql` tự chạy lúc mở DB, chỉ thêm bảng, chỉ mục và trigger trong giao dịch. `bay_catches` giữ từng mẫu cá, khối lượng theo 0,01 kg, ID lượt duy nhất, cần, khu vực, môi trường và thời điểm. Trigger `bay_catch_record` cập nhật số lượng và kỷ lục trong `bay_fish_records` cùng lần ghi. Độ dài bằng nhau giữ kỷ lục trước. Dùng một tiến trình ghi SQLite. `GET /api/fishing?after=0` đọc tối đa 200 con theo tài khoản của cookie. Dùng mã hàng cuối để đọc tiếp. Không có API ghi hoặc nhập thành tích.

1. Đóng gói bằng `npm run build:vm`. Giữ nguyên thư mục nhạc riêng trên VM. Kiểm tra bản mới có `server/fishing.js`, `server/fish-book.js`, `src/camp/lake.js`, `src/daylight.js`, `src/waterfront.js` và SQL 0003.
2. Theo [quy trình sao lưu BumpAnti](OWNERSHIP.md#sao-lưu-và-migration) với thư mục `/var/backups/bumpanti/fishing.XXXXXXXX`. Giữ nguyên khóa phiên và đường dẫn DB. Chạy thử cập nhật hai lần trên `trial.sqlite`, kiểm tra toàn vẹn, khóa ngoại và số dòng cũ. Dừng riêng dịch vụ thử rồi tạo `before.sqlite` bằng `tools/backup-bumpanti.py` trước khi đổi liên kết phát hành. Giữ quyền sở hữu WAL và SHM giống file chính cho DynamicUser.
3. Kiểm tra sức khỏe, đăng nhập, đọc Sổ cá và mở WebSocket. Nếu cần [quay lại bản trước](OWNERSHIP.md#quay-lại-bản-cũ), đổi liên kết và khôi phục cấu hình dịch vụ. Giữ SQLite mới để không mất cá và giao dịch đã ghi. Mã cũ bỏ qua hai bảng mới và chỉ thấy sổ cục bộ. Không tự khôi phục một DB cũ đè lên các giao dịch mới.

### Đề xuất chờ duyệt cho Sổ cá trên thiết bị

Hiện chưa có thao tác nhập. Giữ nguyên khóa `bump-bay/lake/1`. Một số sổ cũ chỉ lưu số lần bắt và một con lớn nhất. Không thể xác minh nguồn gốc bằng cách so khớp kích thước. Đề xuất thêm ngăn **Kỷ niệm trên máy** chỉ đọc, người chơi tự mở và có thể xuất bản sao. Giữ nhãn chưa xác minh, không tạo thêm mẫu cá để khớp số lượng cũ. Chỉ đối soát để công nhận khi có bằng chứng độc lập từ máy chủ, có duyệt và có nhật ký chống nhập lặp. Không cộng vào kỷ lục, phần thưởng hay vật phẩm online trước khi duyệt.

## Kiểm chứng

Chạy trên Node.js 24 trở lên trong thư mục dự án.

```sh
npm test
npm run build:vm
node tools/bench-fishing.mjs
```

`tests/fishing.test.js` kiểm tra phiên, vị trí, giả kết quả, sát hạn, tải lại, nhiều trang, bốn cần, ba thời tiết, bốn buổi, bờ, bến và đảo. `tests/movement-vm.test.js` kiểm tra cookie, cổng vào trại, socket, đổi tab, truy cập chéo tài khoản và menu thử. Đo tải bằng tài khoản mới trên loopback và SQLite tạm trên đĩa, không gửi tải thử tới VM. Bộ tạo tải chạy ở tiến trình khác. Sau khi đi bộ ra bờ sông, 40 kết nối cùng ném, giữ, nhả và xác nhận mỗi sổ có đúng một con. Thống kê SQLite đếm lệnh qua lớp truy cập, chưa tính các thao tác nội bộ của trigger. Băng thông chỉ tính nội dung WebSocket trong lúc câu.

| Chỉ số trên máy cục bộ, Node.js 24 | Một lượt đo |
| --- | --- |
| Số phiên câu thành công | 40/40 trong 25,60 giây |
| CPU trung bình của server | 3,47% một lõi |
| RSS đầu lượt / đỉnh tiến trình | 59,83 / 69,34 MiB |
| Độ trễ xác nhận bắt đầu p95 trên loopback | 4,96 ms |
| SQLite khi câu | 40 lệnh ghi và 40 lần đọc kỷ lục |
| WebSocket hai chiều, trung bình mỗi người | 394,81 byte/giây |

Độ hiếm và thời gian vật lộn khác nhau giữa các lần chạy. Phép đo dùng trạng thái riêng tư khi câu như game hiện tại. Không tính tải đồ họa, chi phí TLS, tài nguyên tải đầu trang hay lưu lượng hoạt động khác của 40 người.

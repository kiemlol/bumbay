# BumpAnti • Tủ đồ, kho xe và phép thử trong game

Áp dụng cho nhánh `experiment/v10-movement-guard` của [BumpAnti](https://bumpanti.style.dev/). Bản trước khi thêm quyền sở hữu là `209e677`. VM thử nghiệm chạy `bumpanti.service` ở cổng 3211. Tủ đồ, kho xe, điện thoại và Casino trên BumpAnti dùng chung SQLite của BumpAnti. Giữ nguyên khóa phiên hiện tại.

## Thử ngay trong game

Mở **Cài đặt → Mod thử nghiệm** khi đứng trên đất ở thị trấn. Chạm một mục để xem lý do, số xu và số xe hiện tại, hoặc chọn **Thử tất cả**. Dấu ✓ là server đã từ chối, dấu ! là chưa chặn, dấu – là thiếu điều kiện. Chạm lại mục màu vàng để xem điều kiện còn thiếu. Lỗi mạng không được tính là đã chặn.

- Dịch chuyển, tăng tốc, bay và gọi xe chưa mua chạy cùng hàm kiểm tra chuyển động từ vị trí đã duyệt. Phép thử xuyên tường dùng một đoạn cố định đi qua vật cản ở thị trấn với hai đầu trống. Server chỉ trả phán quyết, không di chuyển nhân vật hay cộng điểm vi phạm di chuyển vào lịch sử thật.
- Mã đồ, sai ô mặc, mã màu, giá, xu, kho xe giả và mua trùng chạy qua bộ xử lý giao dịch của chính phiên hiện tại. Mua trùng cần một giao dịch đã mua thành công. Nếu đã mua mọi xe thì không có xe chưa mua để thử. Menu không tự mua hộ, cấp đồ, đặt lại dữ liệu hoặc gửi lệnh sang người khác.
- `BAY_GUARD_LAB=1` chỉ có hiệu lực với `BAY_ORIGIN` trên `bumpanti.style.dev` hoặc `127.0.0.1`. Mặc định tắt. Đổi cấu hình rồi khởi động lại dịch vụ để ẩn nút và tắt API. API cần cookie đăng nhập, đúng Origin, tối đa 60 lượt/phút cho mỗi tài khoản. Máy chủ chỉ nhận tên phép thử có sẵn và mã tab.

[Thử gọi xe chưa mua](ownership/ride.jpg) · [Menu ngang](ownership/menu-wide.jpg) · [Trang phục sau tải lại](ownership/reload.jpg)

## Dữ liệu và giới hạn

- Máy chủ lấy định danh từ phiên đã ký giống kho xe trước đây. Mã mời chỉ cấp quyền vào game. Hai trình duyệt có cookie khác nhau là hai tài khoản khách khác nhau. Xóa cookie có thể làm mất quyền truy cập vào tài khoản cũ.
- `bay_grants` có khóa duy nhất theo tài khoản và ID vật phẩm. Lần đầu mở tủ đồ cấp đủ 5 mũ, 5 áo, 4 khăn, 4 kính, 8 màu. Nguồn cấp gồm `free`, `shop`, `event`, `limited`, cùng mã tham chiếu và thời gian. Khi thêm mẫu, nối cuối danh sách trong `src/apparel.js` để giữ ID cũ. Món mới cần quyền cấp rõ ràng. Nếu mở thêm đồ miễn phí hãy bổ sung migration cấp cho tài khoản cũ. Chưa có API cấp vật phẩm đặc biệt từ người chơi.
- `bay_wardrobe` lưu thú đang dùng, 11 bộ đồ theo thú, màu từng ô, thời gian và phiên bản. Trước đây lựa chọn nằm ở `BumpBay.Costumes` của từng trình duyệt. Mở lần đầu bằng trình duyệt có đồ cũ. Tại phiên bản 0, server chỉ nhập lựa chọn hợp lệ trong danh sách miễn phí. Lần lưu đầu tiên thắng nếu hai tab mở cùng lúc. Từ đó SQLite quyết định. Bản offline lưu riêng tại `BumpBay.Costumes.offline` và `bumpbay.garage.v1`. Không gửi sổ xe offline lên VM.
- `/api/wardrobe` chỉ nhận thay đổi theo ô và phiên bản. Sai ID, màu, chủ tài khoản, ô trùng, thiếu quyền hay ghi trên bản cũ đều bị từ chối cả lượt. Người gửi nhận lại trạng thái chuẩn, người khác chỉ thấy bộ đang mặc. Tab cùng tài khoản nhận phần sửa. Khi lỡ một phiên bản, client lấy lại bản đầy đủ. Di chuyển qua WebSocket và HTTP dự phòng không mang theo lựa chọn mặc đồ. Thông tin ở bàn Casino cũng lấy từ server.
- `phone_data` với khóa `garage:<id>` giữ nguyên sổ mua xe. Mỗi lần mua kiểm tra xe tại đúng bục, số dư và giá server, rồi ghi có điều kiện theo phiên bản. Phiên bản cũ hoặc mua trùng trả 409 cùng số dư và xe đã có. Giữ nguyên giá lịch sử, 5 xe khởi đầu và 20.000 xu trước giao dịch. Xu ở bàn Casino độc lập với số dư mua xe.
- Lệnh `drive` chỉ xuất hiện khi đổi trạng thái, kết nối lại hoặc cần xác nhận sau mất gói. Server kiểm tra quyền, mặt đất, vị trí đỗ, kích thước và số chỗ rồi mới dùng hạn mức tốc độ xe. Lệnh xuống xe thu hồi quyền tốc độ. Dữ liệu lái là tạm thời theo tab. Tải lại trang tạo tab mới và giữ nguyên kho xe. Hình ảnh và điều khiển vẫn dùng mô hình cục bộ của game.
- Dùng `BAY_MOVEMENT=enforce` trên BumpAnti. Khi tắt hẳn bộ di chuyển, server không thể xác nhận vị trí nên không cấp quyền mua hoặc lái xe. Trong `monitor`, mua và lái vẫn cần vị trí đã duyệt. Nhật ký `ownership` và `movement` có thời gian và lý do, gộp lỗi lặp nhanh. Xem bằng `journalctl -u bumpanti --since '15 minutes ago'`. Không ban tự động.
- Một tiến trình Node là nguồn ghi cho mỗi file SQLite. Bộ nhớ đệm tối đa 256 tài khoản. Nếu bảo trì trực tiếp bằng SQL, dừng dịch vụ trước và khởi động lại sau để nạp quyền mới. Không chạy nhiều tiến trình ghi cùng tệp. Các bảo vệ này thuộc bản VM, không áp dụng cho bản HTML chơi độc lập.

## Sao lưu và migration

Chỉ thao tác trên VM BumpAnti. Gói mới phải nằm trong thư mục phát hành riêng với đủ tài nguyên và tệp âm thanh sẵn có trên VM. Chạy lệnh trong shell root. Thay `RELEASE` bằng tên thư mục bản mới đã kiểm tra. Kiểm tra dung lượng trống và số người đang kết nối trước khi khởi động lại.

```sh
set -eu
grep -Fxq 'BAY_ORIGIN=https://bumpanti.style.dev' /etc/bumpanti/server.env
cd /opt/bumpanti
next=/opt/bumpanti/releases/RELEASE
test -f "$next/server/ownership.js"
install -d -m 700 /var/backups/bumpanti
backup=$(mktemp -d /var/backups/bumpanti/ownership.XXXXXXXX)
readlink -f current > "$backup/previous"
cp -a /etc/bumpanti/server.env /etc/systemd/system/bumpanti.service "$backup/"
python3 "$next/tools/backup-bumpanti.py" "$backup/trial.sqlite"
cd "$next"
DB="$backup/trial.sqlite" /usr/local/bin/node --input-type=module <<'JS'
import {openBayDatabase} from './server/database.js'
for (const pass of [1, 2]) {
  const db = openBayDatabase(process.env.DB)
  console.log(pass, db.prepare('PRAGMA integrity_check').bind().all().results)
  db.close()
}
JS
echo "$backup"
```

SQLite Backup API đọc cả các trang đã commit trong WAL. Không sao chép riêng file đang mở. Chỉ tiếp tục nếu cả hai lần kiểm tra đều trả `ok`. File `drizzle/0002_ownership.sql` được chạy tự động, chỉ thêm hai bảng trong một giao dịch. Từ thư mục gói mới, dùng tiếp các biến ở trên.

```sh
cd /opt/bumpanti
systemctl stop bumpanti
python3 "$next/tools/backup-bumpanti.py" "$backup/before.sqlite" || {
  systemctl start bumpanti
  exit 1
}
ln -s "$next" current.next
mv -Tf current.next current
systemctl start bumpanti
curl --retry 8 --retry-connrefused --fail http://127.0.0.1:3211/healthz
```

Giữ `before.sqlite`, cấu hình và thư mục cũ ngoài vùng web. Xác minh đăng nhập, mở tủ đồ, xem kho xe, tải lại và nhận phản hồi ở menu thử. Khi có lỗi hãy quay lại ngay theo hướng dẫn dưới đây.

## Quay lại bản cũ

Đặt `backup` thành đường dẫn đã in khi sao lưu. Bản trước đọc được SQLite đã nâng cấp nên ưu tiên đổi mã để giữ các giao dịch sau thời điểm chuyển bản.

```sh
cd /opt/bumpanti
previous=$(cat "$backup/previous")
test -f "$previous/server/vm.js"
systemctl stop bumpanti
ln -s "$previous" current.rollback
mv -Tf current.rollback current
cp -a "$backup/bumpanti.service" /etc/systemd/system/bumpanti.service
cp -a "$backup/server.env" /etc/bumpanti/server.env
systemctl daemon-reload
systemctl start bumpanti
curl --retry 8 --retry-connrefused --fail http://127.0.0.1:3211/healthz
```

Chỉ khôi phục DB khi thật sự cần quay về thời điểm sao lưu. Giao dịch mới hơn sẽ không xuất hiện trong bản phục hồi. Dừng dịch vụ, kiểm tra `PRAGMA integrity_check` trên `before.sqlite`, lưu nguyên bộ file hiện tại trước khi thay. Không ghép WAL cũ với DB đã khôi phục.

```sh
systemctl stop bumpanti
cd /var/lib/bumpanti
hold=$(mktemp -d /var/backups/bumpanti/recovery.XXXXXXXX)
install -m 600 "$backup/before.sqlite" restored.sqlite
chown --reference=game.sqlite restored.sqlite
for f in game.sqlite game.sqlite-wal game.sqlite-shm
do
  if test -e "$f"
  then mv "$f" "$hold/"
  fi
done
mv restored.sqlite game.sqlite
systemctl start bumpanti
curl --retry 8 --retry-connrefused --fail http://127.0.0.1:3211/healthz
```

## Kiểm chứng

Chạy `npm test`, `npm run build:vm` và `node tools/bench-movement.mjs --ownership`. Dùng Node.js 24 trở lên. Đo tải trên máy cục bộ với SQLite tạm trên đĩa, 40 phiên đã đăng nhập và tiến trình tạo tải riêng. Động tác đổi đồ xảy ra đồng loạt sau 4 giây chỉ di chuyển. Đếm câu lệnh qua lớp truy cập SQLite sau khi khởi động. Băng thông chỉ tính nội dung WebSocket, chưa gồm HTTP, TLS hoặc tài nguyên tải đầu game.

| Chỉ số | Kết quả một lần đo cục bộ |
| --- | --- |
| Thời gian và tải | 12,05 giây, 7.400 mẫu, 0 hiệu chỉnh sai |
| CPU trung bình của tiến trình | 7,93% của một lõi |
| Bộ nhớ RSS cao nhất | 84,95 MiB |
| SQLite | 0 đọc, 0 ghi khi chỉ di chuyển. 40 lượt đổi đồ tạo 40 lần ghi |
| Độ trễ truyền mẫu p50 / p95 | 33,59 / 64,43 ms |
| Phản hồi lưu đồ p95 | 43,56 ms |
| Tổng lưu lượng nhận / gửi | 98,76 / 932,39 KiB mỗi giây |

Phép đo mô phỏng di chuyển và đổi đồ, chưa phản ánh 40 máy thật cùng dựng hình hay độ trễ mạng di động. Có kiểm thử tách riêng cho mua xe đồng thời, thiếu xu, quyền bị thiếu, ghi đè từ tab cũ, kết nối lại, điều khiển xe, bàn Casino và khôi phục sau khi khởi động lại. Kiểm tra giao diện bằng Chromium cảm ứng dọc 390 × 844 và ngang 844 × 390.

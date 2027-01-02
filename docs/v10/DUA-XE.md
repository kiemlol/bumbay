# Đua xe dùng bốn map Duaxe

Nhánh `feature/v10-compass-bay`. Nguồn
[kiemlol/Duaxe](https://github.com/kiemlol/Duaxe), commit
`1c6cad62a13a1ffbb15826cf3007162063b6fe05`.

Đã thay đường đua Neon và cơ chế ba vòng tự ôm cua cũ bằng bốn map gốc
Nhật Bản, Ai Cập, Vịnh Hải Tặc và Đảo Khủng Long. Giữ cơ chế drift theo
ba nấc, tăng tốc, bám đuôi, nhảy và biểu diễn, vật phẩm, chướng ngại đặc
trưng từng map, xem lại và trao giải.

Nhân vật, trang phục, xe máy và ô tô lấy từ Bump Bay. Người chơi chỉ chọn
được xe đã có trong gara. Năm đối thủ máy dùng những nhân vật và xe hiện
có. Các rig người lái và thú cưỡi Duaxe đã được bỏ khỏi gói tải. Đua hiện
là một người chơi cùng năm đối thủ máy, giống nguồn gốc. Phòng đua nhiều
người thật chưa nằm trong lần tích hợp này.

## Kiểm tra

- Đạt 339/339 kiểm thử, gồm vật phẩm, drift, chướng ngại hai đảo, quay lại
  cảnh đua và bảo vệ tuyến máy chủ. Các bộ kiểm thử casino, camping, giao
  dịch, lưu dữ liệu và tương tác giữa người chơi vẫn đạt.
- `npm run build:vm` và `npm run offline` đều thành công.
- Xem trực tiếp trong Chromium với WebGL trên màn hình dọc 390×760 và
  ngang 820×400. Đã kiểm tra SH, Dream và Manta. Bốn map giữ dữ liệu
  hình học gốc, người lái dùng tư thế cầm lái của Bump Bay.
- Bản VM dùng trang đua cùng nguồn có tên chứa hash. Trang game chính
  vẫn cấm nhúng. Chỉ trang đua mới cho phép iframe cùng nguồn.
- Bản offline nhúng font và gói mô hình. Công cụ tạo lại dữ liệu và thông
  tin nguồn nằm trong [hướng dẫn nguồn](../../cup/README.md).

## Ảnh trong game

![Nhật Bản và SH](dua-xe/nhat-ban.png)

![Manta từ gara hiện tại](dua-xe/gara-manta.png)

![Ai Cập](dua-xe/ai-cap.png)

![Vịnh Hải Tặc](dua-xe/hai-tac.png)

![Đảo Khủng Long](dua-xe/khung-long.png)

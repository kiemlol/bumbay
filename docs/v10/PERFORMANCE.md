# V10 · Đo hiệu năng trên iPhone thật (bản thử nghiệm)

Bộ đo này bổ sung cho `KIEM-THU.md` (báo cáo hiện có vẫn mang tiêu đề V9).
Nó không tuyên bố rằng V10 đã đạt 60 hoặc 120 FPS trên iPhone.

## Mở bản thử nghiệm

Trên máy tính, lấy nhánh thử nghiệm chứa bản vá (không dùng nhánh main).
Cài phụ thuộc rồi dựng và phục vụ bản đó trong mạng LAN tin cậy:

```sh
npm ci
npm run build
npm run preview -- --host 0.0.0.0
```

Trên iPhone cùng mạng Wi-Fi, dùng Safari mở địa chỉ IP nội bộ của máy tính
(ví dụ `http://192.168.1.20:4173/?perf=1`; thay bằng IP và cổng thật).
Không mở cổng ra Internet hoặc triển khai bản chính thức để đo.
Có thể dùng một máy chủ thử nghiệm HTTPS đã được cho phép thay cho LAN.

- Không có tham số `perf=1`: không có bảng đo, không gắn bộ theo dõi renderer,
  không ghi mẫu, không có callback rAF mới; vòng lặp game gốc được dùng trực tiếp.
- Có `?perf=1` (hoặc `&perf=1` nếu URL đã có tham số): bảng đo xuất hiện
  sau khi game tải thành công, nhưng vẫn chưa ghi. Bấm **Bắt đầu đo**.
- Bảng đo cập nhật khoảng một giây/lần: FPS, thời gian khung trung bình,
  số khung trên 20 ms và kích thước drawing buffer thực tế.
- Bấm **Dừng đo** để kết thúc và tạo JSON. **Chia sẻ JSON** xuất hiện nếu
  trình duyệt hỗ trợ chia sẻ file (Safari: có thể lưu vào Tệp). Luôn có
  **Tải JSON**; nếu không dùng được, chọn **Sao chép JSON** và sao chép thủ công
  trong ô văn bản khi trình duyệt không cho phép clipboard.
- Bấm **Đo lại** để bắt đầu phiên mới (xóa báo cáo cũ chưa tải).
  Mỗi phiên tự dừng sau tối đa 15 phút thời gian tường hoặc 120.000 callback
  được quan sát. Không tải dữ liệu lên máy chủ, không ghi localStorage.
  Tải JSON trước khi tải lại/đóng trang.

## Quy trình đề xuất

Ghi thêm bên ngoài JSON: mẫu iPhone, iOS và Safari, chế độ nguồn điện thấp,
màn hình dọc/ngang, mức nóng ban đầu và tình trạng mạng. Giữ cùng cấu hình
và thao tác nếu so sánh trước/sau. Đợi game tải xong rồi khởi động một lúc
trước mỗi lượt. Mỗi lượt xuất một file riêng để tránh trộn cảnh:

| Lượt | Thao tác | Thời lượng gợi ý |
| --- | --- | --- |
| Thị trấn | Đứng yên, chạy quanh quảng trường đông người, xoay camera | 60–120 giây |
| Di chuyển | Lái xe qua các khu vực, quay camera; thử dọc rồi ngang ở hai lượt riêng | 60–120 giây |
| Minigame | Một trận đủ 4 nhân vật, chạy, va chạm, bế/ném | 60–120 giây |
| Cảnh phụ | Khu cắm trại/câu cá, café, túi đồ; đo riêng lúc duyệt điện thoại | 60–120 giây mỗi cảnh |
| Duy trì | Chơi liên tục qua các cảnh thường dùng để xem FPS tụt khi máy nóng | 10–15 phút |

Nên kiểm tra cả URL bình thường để xác nhận giao diện/điều khiển gốc.
Nếu cần thử khả năng đổi hướng, thực hiện ngay trong phiên riêng và so sánh
`resolutionChanges`. Ghi rõ các lần chủ động chuyển tab, khóa màn hình hoặc
mở bảng tĩnh để giải thích số liệu. Không dùng FPS mô phỏng Node/video để
thay cho kết quả Safari.

## Đọc JSON (schema 1)

- `summary.averageFps` = số khoảng khung hợp lệ / tổng thời gian các khoảng
  đó (đơn vị giây), không lấy trung bình các giá trị FPS tức thời.
- `frameTimeMs`: min, mean, p50, p95, p99, max. Phân vị theo nearest-rank,
  giá trị càng thấp càng tốt. Không đủ hai khung liên tiếp thì giá trị là null.
- `overBudget`: số lượng và tỷ lệ các khoảng dài hơn 8,333 ms (ngân sách 120 Hz),
  16,667 ms (60 Hz), 20 ms (khung chậm dùng trên HUD), 33,333 ms (30 Hz),
  50 ms (khựng rõ). Đây là ngưỡng thời gian cố định, không phải suy đoán tần số
  tối đa của màn hình; đo gần biên có thể dao động do lượng tử hóa timestamp.
- `byScene` phân tách thị trấn, phương tiện, bơi, tổng quan, minigame, café,
  câu cá/cắm trại, túi đồ, bảng UI và cảnh duyệt điện thoại có giới hạn 24 FPS.
- `resolutions` chứa chiều rộng/cao drawing buffer WebGL theo pixel thực,
  viewport CSS, devicePixelRatio và số callback có render ở cấu hình đó.
  `resolutionChanges` ghi mốc thời gian/thứ tự đổi độ phân giải trong phiên.
  Viewport CSS không phải kích thước vùng vật lý của tấm nền iPhone.
- `samples`: các hàng theo `sampleColumns`, dùng để phân tích biểu đồ
  frame time, cảnh và độ phân giải (thời gian tương đối tính từ lúc bắt đầu).
- `renderedFrames`: số callback game có ít nhất một lần render vào framebuffer
  mặc định; nếu render nhiều lần trong một callback chỉ đếm một.
  `noRenderCallbacks` gồm callback không dựng khung màn hình (ảnh offscreen,
  giao diện tĩnh, bỏ qua khung có chủ ý). Duyệt điện thoại được giữ khoảng
  bỏ qua có chủ ý trong FPS của chính cảnh đó.
- `interruptions` đếm gián đoạn do ẩn trang và mất WebGL context.
  Không cộng thời gian chuyển cảnh, callback tĩnh hoặc thời gian ở nền vào
  khoảng khung. `wallDurationMs` là tổng thời gian tường, có thể dài hơn
  `summary.measuredMs`. Không dùng `renderedFrames / wallDurationMs` làm FPS.

## Phạm vi và giới hạn

Đây là cadence của các lần gửi render đến framebuffer màn hình, từ timestamp
rAF không bị clamp của game. Không phải phép đo GPU thực thi, phần cứng
display present, tần số làm tươi màn hình, công suất hay nhiệt độ. Không dùng
readback GPU, không thay đổi `dt`, tích lũy vật lý, điều khiển, nội suy,
chất liệu, bóng, LOD, pixel budget hay cap 24 FPS hiện có. Khi phiên đo dừng,
renderer.render được phục hồi. Khi đang ghi vẫn có chi phí nhỏ của bộ đo và
HUD; tạo JSON chỉ diễn ra lúc dừng. Các phép đo dài bất thường trong lúc
game vẫn render được giữ lại, không dùng mức clamp 0,166 giây của mô phỏng.

Chạy kiểm thử độc lập:

```sh
node --test tests/performance-probe.test.js
npm test
npm run build
```

Không ghép nhánh vào main, tạo bản phát hành hoặc đưa lên môi trường chính thức
cho đến khi duyệt kết quả iPhone thật.

## Kết quả xác minh bản vá

- Node: 10/10 bài kiểm thử bộ đo đạt, bao gồm logic HUD/export với renderer
  và DOM giả lập, chưa phải kiểm thử giao diện trên Safari thật.
- Vite: `npm run build` thành công với mã nguồn và ảnh inline đã tải.
- So sánh `npm test` trong cùng môi trường thiếu một số tài sản nhị phân:
  V10 gốc 80 đạt/21 lỗi, V10 có bản vá 90 đạt/21 lỗi. Danh sách 21 lỗi
  giống nhau, do không có các tệp GLB/BIN của game trong bản sao kiểm thử.
  Cần chạy lại trên checkout đầy đủ tài sản trước khi phát hành.
- Chưa mở được Chromium thực trong môi trường này (thiếu executable).
  Chưa xác minh thao tác Safari, Web Share, tải file hoặc FPS trên iPhone thật.

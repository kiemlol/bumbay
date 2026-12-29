# Kiểm thử V9 · Bước chạy, va chạm và camera

## Nhịp bước

Đối chiếu góc nghiêng trong [clip ProCV do bạn gửi](https://drive.google.com/file/d/1KDwpFWyqG8HxCFsJb0h_0HGkLVe3xxUL/view?usp=drivesdk) dài 16,82 giây, 60 hình/giây. Đoạn 1,38–2,98 giây cho thấy tay đi qua cả hai phía thân. Ở đoạn 9,62–11,22 giây, khi tốc độ tăng chân mở rộng hơn ở cuối bước và tay đối diện đi về trước. Đây là tham chiếu chuyển động. Số liệu trong bảng là của Bump Bay.

Đo Bắp ở sảnh sau đoạn tăng tốc, với kiểu chân mặc định. Một chu kỳ là hai bước, từ lúc một chân chạm đất đến lần tiếp theo của chính chân đó. Góc tay là góc từ vai tới tâm bàn tay so với phương thẳng đứng, chiếu trên mặt phẳng di chuyển. Số âm hướng ra sau. Biên độ chân đo giữa hai cực của tâm chân so với hông theo hướng chạy, tính theo đơn vị mô hình.

| Tốc độ | Chu kỳ/giây V8 → V9 | Góc tay V8 → V9 | Biên độ chân V8 → V9 |
| --- | --- | --- | --- |
| Đi bộ tại 2,304 m/s | 1,241 → 0,985 | −30°…+37° → −45°…+48° | 0,534 → 0,664 |
| Chạy thường tại 6,4 m/s | 2,286 → 1,701 | −22°…+45° → −55°…+55° | 0,779 → 1,073 |
| Chạy nhanh tại 9 m/s | 2,870 → 1,986 | −40°…+41° → −57°…+53° | 0,875 → 1,222 |

Ở tốc độ cao trên V8, góc vai vật lý có lúc đi ngược tư thế đang nhắm tới, làm thu ngắn quỹ đạo tay sau khi trộn. V9 tăng khả năng bám mục tiêu của vai và cẳng tay theo tốc độ trong lúc chạy, giữ mô-men hữu hạn và giảm lực khi bị tác động. Quãng đi trên mỗi chu kỳ tăng theo vận tốc. Tốc độ di chuyển và ngưỡng cần giữ như V8.

## Mất tiếp xúc ở hông

V8 ghim chân theo điểm đích trên nền dù thân vật lý đã rời khỏi điểm đó. Khi ép xiên vào tường, vận tốc dọc tường cũng được cộng vào lực bật. Có lúc điểm đích của khách trong sảnh đổi sang phía đối diện người chơi chỉ trong một bước mô phỏng.

V9 nhả chân theo độ nghiêng, độ lệch hông và tải va chạm. Chân xoay quanh hông trước khi xử lý phần sai lệch còn lại. Sau khi da và tiếp xúc sàn được cập nhật, giới hạn cuối được tính theo hông ở chính tư thế đó. Khách đi vòng theo phía đã chọn và bám theo thân khi bị chặn. Phần lực va vào vật cản chỉ tính theo hướng vuông góc. Cần rời khỏi mặt cản mới ghi nhận va mới. Chiều rộng va chạm của thân gian hàng khớp với khối gỗ 6,43 m.

| Lượt kiểm tra | Mẫu chân | Mẫu có điểm đo ngoài thân | Lần đặt lại bộ xương ngoài dự kiến |
| --- | ---: | ---: | ---: |
| V8 với Bơ đi đầu | 6.080 | 323 | 2 |
| V9 với Bơ đi đầu | 6.080 | 0 | 0 |
| V9 với bốn thú lần lượt đi đầu | 24.320 | 0 | 0 |

Cả hai kiểu chân được thử trong 13 đường chạy. Có ba hướng vào cây, mặt và góc gian hàng, ghế, lối sát trống, giếng, trụ cổng, đu quay và ba hướng lao vào khách. Giữ cần sau va chạm rồi đổi hướng. Khi có hai thú thì đo cả hai. Cứ ba bước vật lý đo một lần, thay đổi hệ số nội suy từ 0 đến 1. Mỗi mẫu là một chân ở một tư thế. Kiểm tra bằng tia từ bên trong bụng qua đỉnh gần nhất của phần chân trên, đối chiếu với mặt tam giác thân đã biến dạng. Đây là phép đo độ chồng tại điểm lấy mẫu. Một số kết quả âm liên tiếp có thể thuộc cùng một lần va chạm. Phép đo không bao phủ mọi tổ hợp trang phục, góc va hay mọi đỉnh lưới.

## Độ ổn định khi camera bám theo

Thân dùng nội suy giữa hai trạng thái vật lý 90 Hz. Trước đây camera và nhịp bước lại lấy trực tiếp mẫu cuối. Ở 60 Hz máy có thể thực hiện xen kẽ một và hai bước vật lý. Ở 120 Hz có cả khung hình không phát sinh bước vật lý mới. V9 dùng cùng phần thời gian dư để tính camera, hướng nhìn, nhịp bước, vận tốc hiển thị và vị trí bóng. Tính toán va chạm vẫn ở 90 Hz.

Khung dọc 390 × 844. Giữ 9 m/s trên đường thẳng. Đo thay đổi lớn nhất của tọa độ ngang trên màn hình của một điểm cố định trên trục di chuyển, sau khi camera đã bắt kịp. Đơn vị là pixel CSS. Phép đo tách phần rung do theo dõi khỏi nhún vai và chuyển trọng tâm chủ ý.

| Nhịp hiển thị mô phỏng | V8 | V9 |
| --- | ---: | ---: |
| 30 Hz | 0,0013 | 0,0013 |
| 60 Hz | 2,5481 | 0,0008 |
| 120 Hz | 3,8214 | 0,0004 |
| Khoảng khung đổi từ 9 đến 24 ms | 4,2800 | 0,0008 |

Lặp lại ở ba mức kéo cần, với camera 60 Hz mô phỏng theo hai tỷ lệ màn hình. Chỉ đo khi tốc độ đã ổn định.

| Cách di chuyển | Khung dọc 390 × 844, V8 → V9 | Khung ngang 844 × 390, V8 → V9 |
| --- | ---: | ---: |
| Đi bộ | 0,6523 → 0,0002 | 0,4484 → 0,0001 |
| Chạy thường | 1,8120 → 0,0006 | 1,2455 → 0,0004 |
| Chạy nhanh | 2,5481 → 0,0008 | 1,7515 → 0,0006 |

Để kiểm tra độc lập với công thức chiếu trong công cụ đo, bản ghi WebGL dùng trực tiếp camera của game. Mỗi bản dựng 96 hình với Bơ ở 9 m/s và vùng vẽ 780 × 1.688. Mức lệch lớn nhất là 2,54775 pixel CSS ở V8 và 0,00024 ở V9. Đoạn quay bắt đầu sau khi camera đã đi theo Bơ 1,38 giây, muộn hơn phép đo trên. Video cắt hai vùng giống nhau, không dùng phần mềm chống rung. Dữ liệu nằm ở `reports/webgl-camera.json`.

Đây là sai lệch do thời điểm lấy mẫu. Nếu GPU không kịp dựng một khung hình thì trình duyệt vẫn có thể giật. Chưa kiểm chứng Safari trên iPhone thật, tốc độ làm tươi màn hình, mức nóng máy hoặc FPS lâu dài. Không suy ra FPS thiết bị từ video xuất theo từng hình.

## Kiểm tra trong game

- 64 bài kiểm thử tự động đã qua, trong đó có đổi hướng, chống trượt, lực khi ghì vào tường, bế, ném, ngã, phục hồi và nội suy quanh điểm đổi chu kỳ bước.
- Chín minigame đều được mở trong Chromium dùng WebGL 2, với bốn nhân vật có trang phục. Mỗi chế độ được dựng ở 780 × 1.688 và 1.688 × 780. Cả 18 lượt không báo lỗi WebGL hoặc mất ngữ cảnh. Đây là kiểm tra hiển thị tại một thời điểm của trận.
- Chạy thêm từng minigame với bốn nhân vật do máy điều khiển, tối đa 16 giây mô phỏng hoặc đến khi kết thúc trận. Ghi được 11.746 bước vật lý, 129 sự kiện trúng đòn, 24 lần nắm và 21 lần bắt đầu ngã. Một số trận chưa kết thúc khi hết thời gian đo.
- Với bản HTML ngoại tuyến, thử chạm ở tâm, kéo ra 89%, lùi về 76%, 65% rồi nhả ở hai kích thước màn hình. Trạng thái chạy nhanh lần lượt là tắt, bật, bật, tắt, tắt. Cần trở về tâm ở cả hai lần nhả.
- Tệp nhân vật trên web giữ nguyên từng byte so với V8. Trong Blender 4.3.2, mỗi bộ xương có 19 chuyển động. GLB biên tập có 28 đoạn được ghi từ bộ giải vật lý của V9, gồm cả lúc lao vào bồn cây và va vào thú khác.

## Thời gian xử lý bốn nhân vật

Đo trên Chromium 156 chạy trong máy Linux của phiên Cloud. Chạy lần lượt V8, V9, V9, V8, V8, V9. Trong mỗi lượt, bỏ hai lần chạy khởi động và giữ lại 12 lần với cùng thao tác. Mỗi lượt gồm 1.332 bước vật lý, 888 khung tính tư thế, 24 lần trúng đòn và 12 lần nắm. Bảng lấy trung vị của ba kết quả từng bản, theo mili giây. P95 là mốc mà 95% mẫu có thời gian bằng hoặc thấp hơn.

| Phần xử lý | Trung vị V8 | Trung vị V9 | P95 V8 | P95 V9 |
| --- | ---: | ---: | ---: | ---: |
| Luật và vật lý | 0,9 | 1,0 | 1,9 | 2,4 |
| Tư thế và bộ xương | 0,3 | 0,4 | 1,0 | 1,2 |
| Tổng mỗi khung | 1,2 | 1,5 | 2,8 | 3,4 |

Trong ba lượt của mỗi bản trên Chromium, V9 tốn thêm 0,3 ms ở trung vị và 0,6 ms ở P95. Thời gian tổng được đo trên từng khung trước khi tính phân vị. Số liệu chỉ bao gồm mã trò chơi, Rapier, nội suy và cập nhật bộ xương. Không tính tải tệp, dựng hình GPU, chi phí giao diện hoặc chờ màn hình. Phép đo độc lập một lượt trong Node.js 24 cho trung vị 1,413 → 1,469 ms và P95 3,036 → 2,846 ms. Các sai lệch nhỏ giữa các lần chạy có thể do tải máy và độ phân giải đồng hồ.

## Đọc các video

Chín cảnh được dựng theo bước mô phỏng ở góc quan sát riêng. Đoạn camera dùng góc nhìn trong game. Tất cả được ghi từng hình, rồi phát lại bằng Chromium ở tốc độ 1×. Khung hình khi va chạm với bồn cây được trích trực tiếp ở giây 6,10. Trình xem ngoại tuyến hỗ trợ tua, lặp cảnh và di chuyển từng khung.

Khi phát MP4 ở tốc độ thường, Chromium trên Cloud báo bỏ 7/386 hình với video V9, 18/1.158 hình với video so sánh và 22/480 hình với video camera trong lượt đo riêng. Đây là số liệu của trình phát video. Khi giải mã lần lượt, FFprobe đọc đủ 386, 1.158 và 480 hình tương ứng. Để xem chi tiết từng điểm tiếp xúc, mở trình xem và bấm +1 hoặc −1. Các phép đo camera và tiếp xúc sử dụng trạng thái gốc trước bước mã hóa video.

## Cách lặp lại

```sh
npm test
node tools/pace-probe.mjs
node tools/join-probe.mjs . 0
node tools/verify-contact.mjs .
node tools/tracking.mjs . --all
node tools/stress.mjs 16
```

Mỗi công cụ đối chiếu nhận thư mục nguồn làm đối số đầu tiên. Các phép đo V8 dùng bản sao của nguồn V8, kèm cùng bộ công cụ đo từ V9. Dữ liệu chi tiết nằm trong thư mục `reports`.

## Bổ sung V10 · Bộ đo hiệu năng thử nghiệm trên thiết bị thật

Báo cáo trên là số liệu của V9, không phải kết quả FPS của V10 trên iPhone.
Bản vá thêm bộ thu FPS, frame time, khung chậm, độ phân giải và JSON độc lập,
chỉ bật qua `?perf=1` và thao tác Bắt đầu đo. Xem
[hướng dẫn đo và đọc JSON](docs/v10/PERFORMANCE.md). Chưa đo trên iPhone thật;
không kết luận FPS V10 hoặc thay đổi vật lý/đồ họa mặc định từ công cụ này.

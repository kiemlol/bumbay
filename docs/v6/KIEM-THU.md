# Bump Bay – Đại tiệc trên biển
## Bản thử chuyển động 6

[Chơi bản thử riêng tư](https://bump-bay-motion.j2mc-3675.chatgpt.site) bằng tài khoản ChatGPT sở hữu dự án. Phiên bản 1 của địa chỉ này dùng bản dựng `dd0c449`. Địa chỉ, mã nguồn và tệp phát hành của bản chính giữ nguyên. Vì hai địa chỉ lưu dữ liệu trình duyệt riêng, hãy chọn lại Bắp hoặc bộ trang phục muốn thử.

**Thử nhanh.** Chọn Bắp ở sảnh. Chạy, đổi hướng đột ngột, nhảy và đáp. Đến sát Mây, giữ nút Đấm qua ba đòn. Vào Lễ hội và chọn Ghế phố trà, rồi bấm Đứng lên. Trong Sinh tồn, đến gần thú khác và giữ nút túm. Di chuyển để kéo, thả nút để ném, hoặc bấm Nhảy trong khi giữ để buông nhẹ. Không có găng đỏ tự động ở cú đầu.

## Kết quả chính

- Cả 46 bài kiểm tra Node đều đạt. Bộ thử bao gồm chuyển chế độ, xử lý đầu vào, va chạm, tủ đồ, chuyển động, tiếp đất, đổi hướng, câu cá, hồi phục, hai kiểu chân và tải model. Chi tiết ở `reports/test.txt`.
- Đã mở lại tệp trong Blender 4.3.2, kiểm tra các nhóm trọng số, modifier, màu đỉnh và lấy mẫu tư thế giữa từng Action. Bốn rig có tổng cộng 111 xương, 55 mesh và 40 Action. GLB trao đổi có 43 mesh hiển thị, 40 clip được nạp và chạy thử bằng AnimationMixer.
- Đã đối chiếu trực tiếp mảng vị trí, pháp tuyến, màu và chỉ mục của 55 mesh trong tệp game với tệp gốc. Tất cả trùng khớp. Thuộc tính xương được thêm riêng. Hai lựa chọn chân bản cũ và chân bông tròn vẫn có trong trò chơi.
- Đã thử Bắp trước bằng cảnh sảnh và võ đài, quan sát chính diện, sau lưng, hai bên, góc thấp và camera chơi bình thường. Sau đó đã áp dụng cho Bơ, Mây và Mè, với khối lượng, vị trí vai, hình đầu và vùng tiếp xúc khác nhau.
- Đã thử bản HTML đóng gói trên Chromium Linux dùng SwiftShader, tắt mạng, cảm ứng mô phỏng, khung nhìn 390 × 844 và 844 × 390. Bộ đệm WebGL là 780 × 1688 và 1688 × 780. Mở sảnh, chọn Bắp, đánh, ngồi, đứng dậy, xoay màn hình và thử mũ trong tủ đồ. Không ghi nhận lỗi JavaScript trong lần thử. Hai chiều dùng cùng công thức lấy mẫu, vật liệu và thiết lập bóng. Chưa đối chiếu bằng đo màu trên màn hình thật.
- Video 10,7 giây dùng mô phỏng và model của trò chơi, với camera thử nghiệm, phông cảnh dựng sẵn từ chính các map và đầu vào có kịch bản. Video chạy 30 hình/giây do xuất từng khung hình, không phải số đo FPS chơi trực tiếp.

## Thử va chạm của Bắp

Từng lần bắt đầu từ trạng thái đứng yên, cùng hướng nhìn. Thay đổi góc, cường độ và độ cao điểm đặt xung. Các thông số là đơn vị mô phỏng. Bộ điều khiển không phát một clip ngã có sẵn. Góc nghiêng được suy ra từ trục đứng của rigid body ngực. Khoảng dịch chuyển là khoảng cách ngang lớn nhất của tâm ngực so với gốc ban đầu.

| Hướng lực | Cường độ | Cao độ | Dịch chuyển | Số bước gần nằm ngang | Ổn định sau chạm sàn |
|---|---:|---:|---:|---:|---:|
| +Z | 3,2 | 1,33 | 1,22 | 0 | 0,28 giây |
| +Z | 8 | 1,33 | 5,18 | 36 | 1,06 giây |
| −Z | 8 | 1,33 | 5,06 | 24 | 1,08 giây |
| +X | 8 | 1,33 | 4,97 | 14 | 0,76 giây |
| −X | 8 | 1,33 | 4,90 | 22 | 0,78 giây |
| +X | 8 | 0,48 | 5,32 | 0 | 0,79 giây |
| +X | 8 | 2,16 | 4,79 | 43 | 0,76 giây |

Một bước kéo dài 1/90 giây. Cột gần nằm ngang đếm số bước có thành phần Y của trục đứng dưới 0,32, bao gồm lúc lộn ngược. Mốc ổn định là thời điểm trục đó duy trì trên 0,988, tốc độ góc dưới 0,43 radian/giây và đã ra khỏi trạng thái ngã. Với lực ngang 8, sau 0,222 giây, dấu nghiêng theo X đổi từ +0,536 sang −0,577 khi đảo chiều. Cùng lực +X, góc nghiêng khi đánh cao vượt xa khi đánh thấp. Các lần thử này dùng công cụ đặt xung trực tiếp trong trận để tách riêng từng tham số.

## Tay, chân và tiếp xúc

Bài thử chạy thẳng ở sảnh đo vận tốc ngang của tâm bàn trụ qua 44 khoảng thời gian liên tiếp có khóa tiếp xúc. Sau khi chỉnh khoảng khóa và đặt lại điểm tựa, tốc độ trượt trung bình là 0,203 đơn vị/giây với dáng chân cũ và 0,429 với chân bông tròn. Lần thử đầu của bản 6 lần lượt là 1,748 và 2,134. Độ cao thấp nhất và cao nhất của chân trụ sau chỉnh là −0,030 đến 0,014 với dáng cũ và −0,012 đến 0,003 với dáng tròn.

Mỗi thú được bế và ném một lượt trong cùng bài đo. Độ lệch khớp là khoảng cách lớn nhất giữa hai đầu neo của một khớp xương. Độ lệch tay đo từ điểm Paw đến đích nắm trong quá trình nâng, bỏ qua 15 bước đầu tiếp cận.

| Thú được bế | Lệch khớp tối đa | Lệch tay tối đa | Điểm mesh thấp nhất so với sàn |
|---|---:|---:|---:|
| Bắp | 0,068 | 0,068 | −0,014 |
| Mè | 0,033 | 0,077 | −0,008 |
| Bơ | 0,073 | 0,070 | −0,026 |
| Mây | 0,040 | 0,071 | −0,013 |

Bảng lấy mẫu một đỉnh trên mỗi 19 đỉnh hiển thị, cách ba bước vật lý. Dấu âm cho biết vẫn có phần lún xuống sàn. Các giá trị không bảo đảm mọi đỉnh và mọi tổ hợp phụ kiện đều sạch xuyên lưới. Va chạm giữa các bộ phận trên cùng nhân vật được lọc để tránh khớp tự đẩy nhau, nên ở góc gập lớn tay vẫn có thể lấn vào bụng hoặc áo. Cần kiểm tra thêm mũ rộng và tai dài trong các cú ngã sát tường.

## Trận tự chơi kéo dài

Đã chạy bốn đối thủ máy, có trang phục, ở cả chín chế độ. Cả chín lượt đều kết thúc theo luật sau tổng cộng 21.383 bước. Kiểm tra tọa độ, vận tốc và các ma trận xương không phát hiện giá trị vô hạn hay không xác định. Trận Sinh tồn có lúc dùng 34 khớp, gồm 32 khớp cơ thể và 2 khớp giữ đối thủ. Khoảng cách hai đầu neo lớn nhất của khớp cơ thể là 0,154 đơn vị ở Vượt sóng. Hai chế độ có điểm tựa riêng là Câu cá và Đua xe không được tính vào số đo khớp. Số liệu từng trận ở `reports/stress.txt`.

## Chi phí trên CPU

Đo bằng Node.js 24.22.3 trên máy Cloud. Ba lượt chạy xen kẽ giữa thư mục nguồn bản 5 và bản 6. Mỗi lượt bỏ hai vòng khởi động rồi lấy 888 khung mẫu, 1.332 bước ở tần số 90 Hz và 4 thú cùng hoạt động. Hai bên nhận cùng chuỗi đầu vào, có người đánh, người nắm và người bị ném. Bản 5 ghi nhận 24 sự kiện trúng đòn và 12 lần nắm, bản 6 ghi nhận 36 sự kiện trúng đòn và 12 lần nắm trong mỗi lượt. Kết quả va chạm có thể khác khi thay bộ điều khiển.

| Công việc trên mỗi khung mẫu | Bản 5, trung vị | Bản 6, trung vị | Bản 5, p95 | Bản 6, p95 |
|---|---:|---:|---:|---:|
| Luật chơi và mô phỏng | 0,015 ms | 1,494 ms | 0,121 ms | 4,604 ms |
| Tư thế và cập nhật ma trận | 0,476 ms | 0,528 ms | 2,227 ms | 2,708 ms |
| Tổng | **0,518 ms** | **2,128 ms** | **2,273 ms** | **6,656 ms** |

Mỗi cột là trung vị của ba thống kê tương ứng. p95 cho biết chi phí mà 95% số mẫu không vượt quá trong một lượt. p99 của tổng chi phí tăng từ 4,941 ms lên 13,193 ms. Phần đo gồm cập nhật luật chơi, mô phỏng, tư thế và ma trận của mesh, không tính nạp model, khởi tạo thế giới vật lý, raster hóa WebGL, giao diện, âm thanh hay độ trễ mạng. Đây là chi phí tăng thêm đáng kể trên CPU. Chưa có cơ sở khẳng định tốc độ 60 FPS trên điện thoại.

| Dữ liệu tải | Bản 5 | Bản 6 |
|---|---:|---:|
| JavaScript chưa nén | 0,78 MB | 5,14 MB |
| Model game | 3,86 MB | 4,61 MB |
| HTML chơi ngoại tuyến | 6,28 MB | 11,65 MB |

Rapier WebAssembly được đóng kèm JavaScript để bản ngoại tuyến chạy được. Khi nén thử gzip mức 6, tổng JS và GLB là 2,10 MB ở bản 5 và 3,79 MB ở bản 6. Dung lượng tải thực tế phụ thuộc máy chủ và bộ nhớ đệm.

## Cơ chế và giới hạn

- Sảnh và bảy chế độ nhân vật di chuyển tự do dùng Rapier 0.21, mỗi thú có 9 rigid body, 8 khớp cầu điều khiển trên ba trục và các collider phụ cho mỏ, tai, chân, mũ và đuôi. Khi bế, hai khớp lò xo tạm gắn hai tay vào thân đối phương. Lực kéo tâm được giới hạn, tay có ngưỡng nhả. Khi thả, vận tốc người bế và vật được giữ cùng tham gia tính vận tốc ban đầu.
- Mô phỏng dùng bước 1/90 giây và nội suy hình ảnh. Luật chơi quyết định di chuyển, phạm vi đánh, điểm, mép bè và hồi sinh. Khi ngã, thân vật lý tác động trở lại vị trí và vận tốc nhân vật. Khi đứng, động cơ khớp hướng các đoạn xương về tư thế đích. Đầu và thân có mô-men hồi phục, tay chân có giới hạn, đầu gối không hiện ra trên lưới. Sóng, bóng, ngọc và vật phẩm vẫn do luật riêng của từng trò xử lý.
- Khi câu cá, đua xe và ngồi ghế hoặc đu quay, hệ thống chuyển sang hệ tọa độ của vật tương tác. Tay bám cần, tay quay hoặc vô lăng bằng IK. Chuyển động thân dùng lò xo, độ nghiêng theo gia tốc, biến dạng và trộn tư thế. Các trạng thái có điểm tựa này không chạy toàn bộ bộ xương ragdoll tự do. Đạo cụ trang trí không có trong danh sách va chạm của sảnh vẫn là cảnh nền.
- Bụng, cổ, má, tai, chỏm tóc, chân và đuôi có trọng số hoặc xương phụ. Tám vùng morph ở thân và đầu được tạo trong Three.js khi nạp. Đầu và đoạn cuối chi nhận thêm hiệu chỉnh khi gần sàn. Động tác đích trong game được tính theo trạng thái mỗi bước. Bộ 40 Action trong Blender và GLB dùng để chỉnh sửa và tham khảo chuyển động, không ghi sẵn các quỹ đạo ngã do Rapier tính.
- Chưa thử Safari hoặc trình duyệt trong ứng dụng ChatGPT trên iPhone thật. Chưa đo độ nóng, thời lượng pin, giới hạn bộ nhớ WebGL, tốc độ GPU, tải qua 5G, đăng nhập bằng phiên iPhone hoặc khả năng duy trì FPS khi chơi nhiều trận. Dịch vụ Sites xác nhận triển khai thành công và chỉ một tài khoản được phép truy cập. Dữ liệu lưu trên bản chính không bị thay đổi.

## Chạy lại kiểm tra

Dùng Node 24, cài gói với npm ci. Chạy các lệnh sau trong thư mục có package.json. Lệnh so sánh với bản 5 cần đường dẫn tới bản nguồn cũ đã cài thư viện. Các tệp số liệu gốc nằm trong thư mục reports.

```sh
npm test
node tools/measure.mjs
node tools/stress.mjs
node tools/bench.mjs .
node tools/bench.mjs ../BumpBay
blender -b models/BayRig.blend --python-exit-code 1 -P tools/check_blend.py
npm run offline
```

Để chạy lại kiểm tra giao diện ngoại tuyến, dùng Python với Playwright và Chromium rồi chạy `python tools/mobile.py` sau khi dựng tệp HTML. Kịch bản chạy riêng trong hồ sơ trình duyệt tạm, chọn sẵn trang phục và ghi ảnh vào thư mục reports.

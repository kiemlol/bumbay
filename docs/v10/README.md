# Thị trấn Vịnh Bông · Giáng sinh bên Sông Ngân

[Máy chủ thử nghiệm · Kiểm tra di chuyển, chạy test và quay lui](MOVEMENT.md)

[Chơi thử riêng tư](https://bump-bay-winter.j2mc-3675.chatgpt.site) · [Bản đồ](map-tall.jpg) · [Dọc](square-tall.jpg) · [Ngang](wide.jpg) · [Ban đêm](night.jpg)

![Toàn cảnh thị trấn trong game](overview.jpg)

## Đấm liên hoàn và nhảy múa

Ở sảnh, chạm **Đấm** bốn lần liền hoặc giữ nút. Bàn phím dùng **J** hoặc **F**. Thú xoay hông, kéo vai và tay ra sau, dồn lực qua chân trụ rồi vung tay theo thân. Sau cú thứ tư, thú tự bật lên, ngửa lưng, đá về trước, lộn một vòng và hạ chân. Có thể thử ở chỗ trống. Đối thủ ra ngoài tầm đá, né sang bên hoặc đứng sau lưng sẽ tránh được đòn.

| Lấy đà | Chạm đích | Đá lên | Lộn ngược |
| --- | --- | --- | --- |
| ![Bơ kéo tay ra sau](combo-wind.jpg) | ![Xoay thân đánh](combo-impact.jpg) | ![Chân vung lên](combo-kick.jpg) | ![Xoay trên không](combo-flip.jpg) |

Một cú đấm kéo dài khoảng 0,51 giây. Nếu quá 0,8 giây tính từ lúc bắt đầu vung tay mà chưa tung cú tiếp theo, bộ đếm về 0. Có thể bấm nhanh để đặt trước các cú còn lại trong chuỗi. Trong trận, đòn đánh có thể bị ngắt khi trúng đòn hoặc bị bế. Các động tác sút bóng, dùng búa và đá khi đang nhảy có cách xử lý riêng.

Khi đứng ở chỗ trống trong thị trấn, chọn **Nhảy múa** hoặc nhấn **N**. Thú quay về máy quay, [bắt chéo tay](combo-cross.jpg), nhún đổi chân, xoay sang bên rồi giơ tay vẽ vòng tròn. Kéo màn hình để xem từ góc khác. Chọn **Dừng**, di chuyển, nhảy hoặc đánh để kết thúc sớm. Nút **Nhảy** vẫn dùng để bật lên. Để biểu diễn với đèn và pháo giấy, vào **Khám phá** và chọn **Sân khấu Vỏ Sò**.

Các mốc đòn đánh, vùng quét của chân và vận tốc bật lên nằm trong `src/combo.js`. `src/motion.js` điều khiển tư thế từng phần thân và bàn tay, `src/puppet.js` truyền vận tốc xoay sang các khối vật lý. `src/dance.js` lưu thời điểm nhấc chân, đổi tay và quay người theo giây. Các chuyển động này dùng chung bộ xương có sẵn của 11 thú.

## Đài Cá Voi

Tâm đài nằm trên [ô gạch trước lối giữa Đu quay hoa và nhà Sinh tồn](whale-square.jpg) tại `x = −7, z = 25`. Chọn **Khám phá** rồi tới **Đài Cá Voi**. Khi bật vòi, máy quay dịch sang bên để nhìn rõ tia nước trên đỉnh cá voi. Nước từ tám vòi đồng rơi vào bể trên rồi tràn qua tám miệng xuống bể dưới. Đèn sáng dần lúc chiều tối. Đài chỉ có hoạt động bật vòi phun. Muốn câu cá, hãy đi ra bờ sông gần đó.

| Ban ngày | Buổi tối |
| --- | --- |
| ![Bể nước hai tầng](fountain.jpg) | ![Viền đèn và nước tràn](fountain-night.jpg) |

## Bơi trên sông và ngoài vịnh

Đến mép nước rồi chọn **Xuống nước** hoặc nhấn **B**. Có thể chạy và nhảy về phía nước khi thấy nút này. Nếu đang câu cá, cất cần trước. Các vùng nước mở thông nhau qua giữa các vòm cầu. Bến tàu thấp, thuyền neo, đá nổi và đài phun nước có vật cản.

| Sát bờ | Thả nổi | Đang bơi |
| --- | --- | --- |
| ![Lối xuống nước](water-entry.jpg) | ![Vằn đạp nước](float.jpg) | ![Mướp bơi ngang](swim.jpg) |

Kéo cần để bơi, kéo ra vành ngoài để tăng tốc. **Bứt tốc** hoặc phím cách tạo một cú đạp mạnh theo hướng bơi. Thả cần để nổi tại chỗ. Đường nét đứt trên [bản đồ](map-tall.jpg) đánh dấu vùng bơi. Khi chạm giới hạn, thú vẫn có thể bơi dọc mép hoặc quay lại.

Chọn **Lên bờ** hoặc nhấn **B** để tìm bờ trống. Nếu đang ở xa, thú tự bơi tới gần rồi bật lên. Kéo cần hoặc chọn **Dừng lại** để hủy. Chọn một điểm khám phá hay nhà trò chơi khi đang bơi sẽ đưa thú lên bờ trước khi đi tiếp.

## Bơ, Đậu và Cốm

[So sánh từng nhân vật từ bốn góc](https://bump-bay-winter.j2mc-3675.chatgpt.site/so-sanh/) · [Góc ba phần tư](profiles.jpg) · [Nhìn từ phía sau](tails.jpg)

![Tạo hình của cả mười một thú trong game](portraits.jpg)

![Bơ, Đậu và Cốm ở góc nghiêng](side-profiles.jpg)

Bơ có tai cụp ôm má, mõm ngắn rộng, mũi nâu sẫm và đuôi thon cong. Đậu có vành tai xòe, lòng tai hồng, vòi cuộn lên và chỏm tóc xanh. Cốm có hàm dài nối liền với má, răng sữa, bụng màu kem và đuôi có gai mềm. Trong **Chọn thú**, từ Bơ vuốt sang phải một lần để gặp Cốm.

Chọn **Jet Jet** để xem bộ áo và mũ từ trước và sau. Kính được căn theo đường mắt và độ nhô của mõm từng thú. Các thú giữ nguyên tên, vị trí trong đội hình, hai kiểu chân và mã lưu trang phục.

Để chỉnh hình, mở `models/BayRig.blend` cho Bơ, Mây, Mè, Bắp hoặc `models/Friends.blend` cho bảy thú còn lại. Hai tệp GLB cùng tên chứa bộ xương và các hoạt ảnh. Trò chơi đọc `public/crew.glb` và `public/friends.bin` với trọng số và điểm gắn phụ kiện đã xuất.

`models/breeds.py` lưu số đo từng loài. `models/fighters.py` dựng hình và tô màu theo đỉnh, còn `models/rig.py` gắn xương và xuất tệp. Chạy `npm run models:portraits` với Blender 4.3 để tạo lại cả hai nhóm từ mã. Lưu riêng những file Blender đã chỉnh bằng tay vì lệnh này ghi lại các tệp đầu ra.

### Chọn thú trong phòng thay đồ

![Hàng thú trong phòng thay đồ ở màn hình ngang](friends-wide.jpg)

Chạm một thú bên cạnh, vuốt ngang trên nhân vật hoặc dải chân dung, bấm hai mũi tên hoặc dùng phím trái và phải. Dải này quay vòng qua đủ 11 thú. Chạm nhân vật ở giữa để xem lại động tác chào. Nút xoay cho xem cả mặt sau.

Chọn **Phối đồ**, thử đồ rồi bấm **Áp dụng** để xem trên thú đang chọn. **Lưu nhân vật** xác nhận đội hình và trang phục. Dấu × hoặc Esc ở màn chọn thú hủy các thay đổi chưa lưu. Bạn cũng có thể đến **Tiệm thời trang** trên phố để thử và lưu bộ đồ.

Trong chế độ hai người, dùng **Người 1** và **Người 2** để chọn từng vị trí. Khi chọn thú đã có trong đội, hai thú đổi chỗ.

### Tủ đồ và Jet Jet

| Chọn thú | Quế mặc bộ Jet Jet | Chữ sau lưng |
| --- | --- | --- |
| ![Mười một thú](friends.jpg) | ![Mũ hai đầu hổ và áo cánh lông vũ](jet.jpg) | ![Jet Jet phía trên Đẹp Trai](jet-back.jpg) |

Cốm là thú thứ 11. Mã lưu của mười thú cũ vẫn giữ nguyên. Đội hình vẫn có bốn vị trí. Lựa chọn **Jet Jet** ở hai ngăn **Mũ** và **Áo** có màu cố định. Xoay bằng các mũi tên và bấm **Lưu bộ đồ** để nhớ trang phục riêng cho từng thú trên trình duyệt.

## Dạo phố

Ở quảng trường, kéo ngang trên khoảng trống để xoay trọn vòng, kéo dọc để thay đổi độ cao. Trên bàn phím, nhấn **R** để về hướng mặc định. Hướng tiến của cần ảo và các phím di chuyển đi theo góc nhìn. Kéo sát viền cần để chạy nhanh.

Cây và nhà vẫn ở nguyên chỗ kể cả khi đứng khuất. Hai ảnh bên dưới dùng cùng tọa độ nhân vật. Chỉ góc nhìn thay đổi.

| Đứng sau cây thông | Xoay đi để nhìn thấy thú |
| --- | --- |
| ![Cây ở trước máy](behindTree.jpg) | ![Xoay quanh nhân vật](clearTree.jpg) |

Chín nhà trò chơi nằm dọc mép nam, hai bên [Đu quay hoa](park.jpg). Năm địa điểm, gồm cả [Casino Vịnh Bông](CAFE.md), quay mặt vào quảng trường từ phía đông. [Vòng quay Vịnh Bông](wheel.jpg) ở mép tây. Qua sông để đến [sân khấu Vỏ Sò](show.jpg) bên bờ biển phía bắc. Phần đất nhô ra phía đông bắc đã trở thành mặt nước.

## Bãi cát Sao Mai

Đường lát gạch ven sông nối với ba lối xuống biển ở phía sau khách sạn và sân khấu. Màu cát chuyển dần từ vàng nhạt sang nâu ẩm sát mép sóng. Đứng sát nước để câu cá hoặc chọn **Xuống nước** để bơi. Khu phía nam giữ nguyên nhà, đường đi và trò chơi. Lan can chạy dọc các cạnh vuông, chừa lối qua cầu và ra bến thuyền.

![Từ bãi biển nhìn sang cầu Sao Bắc](strand.jpg)

Vào **Cài đặt**, chọn **Đêm**, rồi kéo dọc trên nền cảnh để ngước nhìn hải đăng. Đèn quay hết một vòng trong 10 giây. Tia sáng, thấu kính và vệt sáng trên biển cùng dùng một hướng chiếu.

![Đèn hải đăng Sao Mai](beacon.jpg)

## Nhà xe

Trên thanh dưới, chọn **Điện thoại → Nhà xe** hoặc **Túi đồ → Xe**. Phím **V** mở thẳng ứng dụng Nhà xe. Kéo ngang ngay trên mẫu để xoay xe. Chọn **Đến gara** để chạy tới cửa hàng cạnh Casino. Bước qua cửa, chạm một chiếc xe để đi đến bệ trưng bày, xoay xe, chọn màu và mua. Chọn **Lái ra phố** để nhận xe ngoài cửa. [Ảnh từng góc và hướng dẫn dựng xe](GARAGE.md)

Chọn **Lái xe** để lái Manta, Sóng Xanh hoặc Safari Nắng. Mỗi ô tô có một chỗ. Với **Dream II**, **SH 150i**, **Satria F150** và **Lime R**, chọn **Đi một mình** hoặc một trong ba bạn thú. Nếu đang chơi hai người trên cùng máy, bạn thú của người chơi thứ hai có dấu **P2**. Người lái điều khiển xe, bạn ngồi sau đi cùng và xuống tại điểm đến. Ghế sau dùng nhân vật trong phiên chơi hiện tại, chưa có kết nối giữa hai thiết bị.

Trên xe máy, đuôi bám theo hông, có góc nâng và độ lùi riêng theo từng loài, trang phục và vị trí ngồi. Khi xuống xe, đuôi trở về tư thế đi bộ.

| Bắp lái Dream II | Bắp lái SH 150i |
| --- | --- |
| ![Đuôi dưới áo Jet Jet trên Dream](tail-dream.jpg) | ![Đuôi dưới áo Jet Jet trên SH](tail-sh.jpg) |

![Chọn xe Dream II và người ngồi sau](garage.jpg)

![Bơ lái SH, Mây ngồi sau nghiêng về trái](sh.jpg)

Bơ đưa hai chân về trước. Mây ôm hai bên eo Bơ, nghiêng người sang trái và thả mỗi chân sang một bên yên. [Nhìn từ bên hông](sh-side.jpg) · [Nhìn chéo từ sau](sh-rear.jpg)

| Thao tác | Trên màn hình | Bàn phím |
| --- | --- | --- |
| Tăng ga | Giữ **Ga** hoặc đẩy cần lên | W hoặc phím cách |
| Rẽ | Kéo cần sang hai bên | A và D |
| Phanh | Giữ **Phanh** | J |
| Lùi | Kéo cần xuống | S |
| Đổi giữa ba góc nhìn | **Góc nhìn** | V |
| Xuống xe | **Xuống xe** | E |

Khi lên xe, camera nằm **phía sau** với cùng khoảng cách và độ mở như khi đi bộ. Chạm **Góc nhìn** hoặc nhấn **V** để chuyển sang **trên cao** (nhìn xuống 74°, xa hơn 10%), rồi **góc nhìn thứ nhất** qua tay lái và trở lại phía sau. Ở góc thứ nhất, đồng hồ trên xe hiển thị tốc độ theo km/h.

Kéo trên vùng trống để nhìn quanh. Nhấn **R** để trở về phía sau xe. Tăng ga, phanh và lùi đều giữ góc đã chọn. Khi trời tối, mặt đèn pha và vùng đường phía trước sáng cùng lúc. Đèn của Dream II, Satria và Lime R quay theo tay lái. Cụm đèn SH và hai dải đèn Manta gắn trên thân xe. Khi gặp vật cản, nhả ga, lùi lại rồi rẽ. Xuống xe trước khi vào nhà trò chơi, câu cá hoặc mở bản đồ.

[Chọn bạn](sh-menu.jpg) · [Phía sau](sh-tall.jpg) · [Từ trên cao](sh-road.jpg) · [Góc nhìn thứ nhất](sh-wide.jpg)

## Hai bờ Sông Ngân

[Sông Ngân](arch.jpg) rộng 28 m. Từ bờ sông đến mép kè phía bắc là 34 m, riêng hai bãi cát vươn xa hơn theo đường triều. Phần đất phía nam sâu 52 m. Chín nhà trò chơi nằm sát mép nam, năm cửa tiệm sát mép đông. Vị trí hải đăng không đổi. Mặt kè cao hơn mực nước 1,56 m. Đi [cầu bên trái](cross-tall.jpg) để tới lối qua [cầu Sao Bắc](bridge.jpg) lên [Đảo Dã Ngoại](island.jpg) và Hải đăng Sao Mai. [Cầu bên phải](arch.jpg) thẳng hướng [bến thuyền](sail.jpg). Cả hai cầu qua sông có mặt đường cong, cao nhất ở giữa cầu, cách mặt quảng trường 2,05 m.

Dọc lan can có tám ghế ở bờ nam và sáu ghế ở bờ bắc. Đi vào lối giữa ghế và lan can rồi chọn **Ngồi nghỉ** để nhìn ra sông. Trong 16 điểm của **Khám phá** có hai ghế đại diện. Mười hai ghế còn lại dùng được khi đi bộ tới gần. [Khi ngồi](seat-rear.jpg), máy quay ở sau lưng, cùng khoảng cách và góc mở như khi đứng. Vuốt để xoay, nhấn R để nhìn ra sông trở lại. Chọn **Đứng lên** hoặc di chuyển để rời ghế.

[Ghế bờ bắc](bench-north-tall.jpg) · [Ghế bờ nam](bench-wide.jpg)

![Hàng ghế trước quảng trường](bench-wide.jpg)

## Chín nhà trò chơi

**M** mở bản đồ. Chạm tên trò chơi để tự đi, chạm cửa khi nhìn từ phía trước hoặc tự điều khiển. Đứng yên hai giây trong phạm vi cửa để vào. Bước ra khỏi vùng chờ, đấm hoặc nhảy sẽ ngắt đếm. Hai cánh mở vào trong, thú [bước qua ngưỡng cửa](entry-tall.jpg) rồi tới màn hình chọn trận. Khi chọn **Về sảnh**, thú [đi ra](exit-tall.jpg) và dừng bên ngoài vùng chờ.

| Số trên bản đồ | Điểm đến | Dấu hiệu nhận biết |
| --- | --- | --- |
| 1 | [Sinh tồn](hall-night.jpg) | Cúp vàng đính sao và hai võ sĩ đeo găng |
| 2 | [Bóng đá](sports.jpg) | Bóng ghép từng múi, lưới cầu môn và đèn sân cỏ |
| 3 | [Săn kho báu](mine.jpg) | Rương khóa đồng, pha lê và cuốc chim |
| 4 | [Vượt sóng](surf.jpg) | Thuyền buồm giữa hai ngọn sóng cuộn bọt trắng |
| 5 | [Chuyền bom](forge.jpg) | Bom viền đinh tán và ngòi nổ tóe lửa |
| 6 | [Lây nhiễm](lab.jpg) | Huy hiệu dạ quang và bình thí nghiệm |
| 7 | [Đua xe](car.jpg) | Lốp có rãnh, vành năm chấu và cờ ca rô |
| 8 | [Câu cá · Trại Hồ Thông](CAMP.md) | Cá vàng vây xòe, cần câu và giỏ cá |
| 9 | [Giữ tiệc](cake.jpg) | Bánh kem nhiều tầng, anh đào và hai thú đội vương miện |

| Câu cá lúc lên đèn | Vượt sóng ban ngày |
| --- | --- |
| ![Cá vàng với vảy, mang và tia vây](anglers.jpg) | ![Thuyền buồm và hai ngọn sóng](surf.jpg) |

## Câu tự do và đổi mùa

Mở [Túi đồ](CAMP.md) bằng **I** hoặc nút **Túi đồ** trên thanh dưới. Chọn **Cần câu → Cầm cần** rồi đi đến [bờ sông](rod-bank.jpg), bờ biển hoặc bến tàu. Bấm **Câu cá** (C). Giữ nút ném (J), rê ngang hoặc dùng A và D để ngắm rồi nhả. Khi hiện **Giật cần!**, giữ để kéo, nhả khi dây căng. Chọn **Câu tiếp** hoặc **Khoe** sau khi bắt được cá. Di chuyển để đổi chỗ, nhấn X để cất đồ đang cầm. Trên ba cầu và ở Đài Cá Voi, nút câu và phím tắt đều bị tắt.

Nhân vật xoay về phía nước, nhấc cần rồi vung tay. Góc máy trở về hướng cũ khi cất cần, trừ khi người chơi đã kéo để xoay góc nhìn trong lúc câu.

Nền lát gạch xám vuông, vẫn thấy các đường chỉ dưới tuyết. Dọc bờ kè, cạnh đu quay và sân khấu có 12 [cây thông nhỏ](festive-tall.jpg) với đèn, châu đỏ và vàng, ngôi sao, người tuyết và hộp quà.

**Cài đặt** lưu hai lựa chọn trên trình duyệt. Ánh sáng tự động khởi đầu lúc 15 giờ và chạy đủ một ngày sau tám phút thời gian chơi. Có thể chọn ngày, [chiều](sunset.jpg) hoặc đêm cố định. [Thông Giáng sinh](festive-tall.jpg) có đèn sáng dần khi nắng tắt. **Trời ấm** bỏ tuyết và thay thông trang trí bằng cây thường, giữ đường đi và kiến trúc. [Xem cùng quảng trường khi trời ấm](summer.jpg).

## Chạy và kiểm tra

Ảnh ở phần hướng dẫn xe SH và một số địa điểm được chụp ở bản V10 trước khi dời nhà. Xem [toàn cảnh mới](overview.jpg) để đối chiếu vị trí.

Dùng Node.js 22.12 trở lên và trình duyệt WebGL 2.

```sh
npm ci
npm test
node tools/check-water.mjs
npm run offline
npm run dev -- --host 127.0.0.1 --port 3746 --strictPort
```

`npm run build` tạo bản web trong `dist/`. Với đường dẫn con, dùng `npm run build -- --base=/v10/`. `npm run offline` đóng gói thêm `dist/BumpBay.html`, có cả model và phông chữ. Không cần Blender để chạy game.

Khi máy chủ phát triển đang chạy, dùng Python, Playwright và Chromium tại `/usr/bin/chromium` để thử thêm.

```sh
python tools/check-winter-input.py http://127.0.0.1:3746/
python tools/check-town.py ../winter-shots http://127.0.0.1:3746/ square square-tall wide night behindTree clearTree entry-tall exit-tall cast-tall no-cast-bridge-tall no-cast-fountain
PORT=3746 python tools/venues.py
```

## Chỉnh model và cảnh

Đọc [tiêu chuẩn thiết kế model 3D](../../AGENTS.md) trước khi tạo mới hoặc sửa bất kỳ tài sản 3D nào. Kiểm tra cả đường bao từ xa và các chi tiết nhỏ khi nhìn sát trong game.

- `models/town/marquees.py` dựng khung nhà, biển, tủ trưng bày, đạo cụ và mái. `sea_crests.py` chứa lưới cá, vây, sóng và thuyền. `exhibits.mjs` tạo dáng 18 tượng từ nhân vật và trang phục trong game trước khi Blender giảm số tam giác. Cần cài các gói Node và có sẵn `public/crew.glb` cùng `public/friends.bin`.
- `models/town/letters.py` dựng chữ nổi từ hai bộ ký tự Latin và tiếng Việt của Nunito 1000. Python của Blender cần `fontTools` và `brotli` để đọc WOFF2, cùng `skia-pathops` để hợp nhất nét chồng lên nhau trước khi tạo viền nổi.
- `models/town/changing.py` dựng phòng thay đồ cùng bao cát và bình chữa cháy. `src/selection.js` giữ đội hình thử và xử lý vuốt. `src/studio.js` chỉ vẽ phòng thay đồ khi mở màn chọn thú bằng bộ dựng hình dùng chung với game.

- `src/pets.js` giữ mã thú, tên, khối lượng và thông số đầu, mõm, tai dùng khi va chạm. Thêm loài mới ở cuối để giữ thứ tự đội hình đã lưu.
- `src/fountain.json` chứa cao độ nước, miệng vòi và bán kính bể dùng chung cho Blender và Three.js. Khi thay đổi kích thước, dựng lại cả thị trấn. `src/fountain.js` tính quỹ đạo nước theo trọng lực, thay đổi vận tốc theo áp lực vòi và dùng cùng tọa độ điểm rơi cho bọt, gợn và tia nước. Mặt nước, phản sáng và khúc xạ được xấp xỉ bằng shader thời gian thực để chạy trên web.

- `models/Vinh-Bong.blend` có 62 mẫu chỉnh được, lớp màu Pigment và UV Surface. Mở bằng Blender 4.3.2. `models/town/festival.py` dựng thông tám tầng, cầu vòm có đèn treo và gọi trình dựng chín nhà. `models/town/quayside.py` dựng lan can bờ sông và thông nhỏ. `shops.py`, `landmarks.py`, `flora.py`, `pier.py` dùng chung công cụ trong `kit.py`.
- Chạy `npm run models:town` khi cần dựng lại từ script. Lệnh ghi lại cả tệp Blender và `public/bay.bin`. Sao lưu chỉnh sửa thủ công trước khi chạy. Chữ tiếng Việt cần phông Noto Sans Bold tại `/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf`.
- `pack.py` giữ 17 mẫu cũ trong thư viện Blender. Gói web chứa 42 mẫu thị trấn cùng phiên bản nhẹ cho chế độ toàn cảnh và ba model của phòng thay đồ. Thuộc tính `fixture` đánh dấu bóng đèn, cửa kính và bảng hiệu trước khi tính bóng tiếp xúc.
- `src/town.js` quản lý vị trí theo mét, bờ sông, cầu, đường bờ và vật cản. `chart.js`, `walk.js`, `physics.js` dùng chung dữ liệu này. `door.js` xử lý lối vào theo hướng mặt tiền. `src/spans.json` cung cấp kích thước cho Blender, hàm cao độ mặt cầu và lưới va chạm Rapier. `plaza.js` điều khiển di chuyển và tương tác.
- `season.js` điều khiển thời gian, màu trời, sương, hạt tuyết, ánh đèn và hai cánh cửa. `landscape.js` tạo lớp phủ mặt đất và phản chiếu. `scenery.js` giữ model chi tiết khi đi bộ, kể cả ở tiền cảnh. Sương bắt đầu sau nhân vật 15 m theo chiều sâu khung nhìn và đặc dần trong 46 m tiếp theo. Từ 61 m trở đi, sương đã che kín cảnh vật. Góc nhìn dọc của camera tăng thêm 2° khi đi bộ và lái xe ở góc thứ ba. Vật thể tĩnh chỉ được bỏ qua khi toàn bộ hộp bao đã ngoài khung hoặc sau mặt phẳng sương đặc.
- `waterfront.js` thử hướng và tầm quăng theo đường bờ, mép cầu và cao độ từng mặt nước. `angling.js` neo giữa đoạn cán dưới máy câu vào lòng bàn tay và hướng đầu cần theo phao. Nhân vật tiếp tục dùng cùng bộ xương vật lý khi vào và ra khỏi tư thế câu. Tay chuyển dần sang tư thế cầm cần trong 0,55 giây và thu cần trong 0,6 giây.

### Bơi và dựng lại model

- `src/swim.js` mô phỏng lực nổi, lực đẩy theo nhịp quạt tay và lực cản ở 90 Hz. Vùng bơi ước lượng theo ảnh đánh dấu, từ x = −86 đến 79 m và z = −154 đến 54 m. Đổi `swimArea` để căn lại giới hạn. `src/chart.js` đọc cùng giá trị để vẽ khung.
- `src/paddling.js` điều khiển tay bằng IK, giữ chiều dài xương, nghiêng vai và đạp chân lệch pha. Các điểm tác động lên lưới sóng 112 × 112 di chuyển theo người bơi. Lưới giải phương trình sóng hai chiều có giảm chấn ở 60 Hz. `src/landscape.js` dùng độ cao, độ dốc và bọt để dựng mặt nước. Đây là mô phỏng mặt nước cục bộ cho web.
- [Friends.blend](../../models/Friends.blend) có bảy armature. `npm run models:friends` dựng model riêng và xuất [Friends.glb](../../models/Friends.glb) cùng `public/friends.bin`. Bốn thú ban đầu vẫn dùng `crew.glb`. Áo, mũ, chữ và họa tiết được tạo trong `src/jet.js`, gắn theo đầu, tay và thân bằng `src/wardrobe.js`.
- [Dream-II.blend](../../models/Dream-II.blend) gồm 110 mesh có thể sửa. Chạy `npm run models:dream` để dựng lại từ `models/dream.py` và `models/motor.py`. Bản game dùng `public/dream.bin` là glTF nhị phân nén gzip. Bánh, cổ lái, kim đồng hồ, đèn phanh và đèn pha nhận trạng thái khi lái. Sao lưu các sửa đổi thủ công trong Blender trước khi chạy lại lệnh dựng model.

### Model SH

Mở [SH.blend](../../models/SH.blend) trong Blender 4.3 để chỉnh từng nhóm chi tiết. Mẫu SH 150i màu trắng ngọc trai dựa trên ảnh góc ba phần tư bên phải. Các mặt khuất, cụm đồng hồ và biển số trang trí 59-BB 010.10 được dựng bổ sung. Cụm `Steering` quay quanh cổ lái, hai bánh `FrontWheel` và `RearWheel` có tâm quay độc lập. Hệ số kích thước xe trong sảnh là 2,05. Xe nhỏ hơn khoảng 36% theo từng chiều so với bản SH đầu tiên. Hai thú giữ nguyên kích thước lúc đi bộ.

[models/sh.py](../../models/sh.py) dựng lại mẫu từ thông số. Hai lệnh dưới đây lần lượt xuất bản web vào `public/sh.bin` và bản có UV, tệp GLB cùng ba ảnh vào thư mục tạm. Thay đường dẫn nếu cần. Lệnh xuất web không đọc các chỉnh sửa thủ công trong tệp Blender.

```sh
npm run models:sh
blender -b -t 4 --python-exit-code 1 -P models/sh.py -- studio /tmp/SH
```

`src/scooter.js` dò vật cản quanh thân xe, hai bánh, gương và vai người ngồi sau. Độ dốc lấy từ cao độ tại từng trục bánh. `src/riders.js` giải vị trí hai tay theo góc cổ lái và hai bên eo người lái. Vai giữ nguyên vị trí trên thân. Người lái đưa chân về trước, người ngồi sau thả chân sang hai bên yên. Cả hai dùng chân gốc, không cần chạm gác chân. Khi xuống xe, nhân vật trở lại hoạt ảnh và hệ vật lý đi bộ.

## Kết quả kiểm thử

- `tests/combo.test.js` kiểm tra bốn lần chạm, giữ nút, mất nhịp, hướng đá, ngắt đòn, góc lộn của thân và tiếp đất. Có kiểm tra các nhịp nhấc chân đôi, thứ tự hai tay và hai kiểu chân của 11 thú. Chromium với màn hình cảm ứng mô phỏng đã thử nút **Nhảy múa** và chuỗi đòn. Đã xem các tư thế ở 390 × 844 và 844 × 390. Chưa thử bản này trên iPhone thật.
- Bộ kiểm thử bao gồm đổi thú theo vòng, đổi chỗ trong đội, thử đồ, tạo dáng, vị trí đài và tách màu biển hiệu khỏi đèn LED. `tests/lagoon.test.js` kiểm tra chuyển động Cốm, gốc đuôi và khoảng hở với yên trên cả hai xe, tầm sương, hướng câu và các điểm rơi của nước. Các bài trong `tests/portraits.test.js` đo mặt cắt thân và đầu của từng thú trên dữ liệu đã xuất cho game, so chiều ngang với chiều cao từ cổ tới đỉnh đầu, kiểm tra độ đầy của trán và độ tròn của gọng kính. Bộ kiểm thử còn kiểm tra mặc và tháo trang phục, chiều dài xương tay và tỷ lệ chi của cả mười một thú khi bơi, va chạm mép nước, độ tắt dần của sóng, đổi đội hình, trang phục và chỗ ngồi Dream II.
- `node tools/check-water.mjs` quét vùng bơi trên lưới 3 × 4 m. Cả 1.706 điểm nước đã về được mặt đất hợp lệ trong 30 giây mô phỏng mỗi điểm ở bước 1/90 giây.
- Đã thử lưu bộ Jet Jet, gọi cả Dream II và SH 150i, bơi và tự lên bờ qua trình duyệt. Có kiểm tra ba góc lái xe, lối qua các vị trí vừa dọn trống, đường đi giữa 18 điểm, chín nhà, ra vào cửa hai chiều, xoay camera, va chạm và hiển thị khi nhân vật bị che.
- Đã kiểm tra 12 cặp lái và ngồi sau với hai kiểu chân, đánh lái hết sang hai bên khi tiến và lùi, kích thước nhân vật, chiều dài tay, hướng bàn chân, vị trí bàn tay, độ nghiêng, ba cầu, lùi khỏi vật cản và trở lại trạng thái đi bộ. Chromium đã thử chọn bạn, đi một mình, tăng ga, phanh, lùi, rẽ và xuống xe.
- Đã kiểm tra đích thả phao trên 5.743 điểm dọc bờ và bến, lấy mẫu cách 0,5 m. Các bài thử riêng kiểm tra việc chặn câu trên cầu và ở đài phun, cũng như khả năng xuống nước.
- Đã thử lối đi trước 14 ghế, hướng ngồi ở cả hai bờ, đứng lên và chạy qua ba mặt cầu cong bằng Rapier. Đã kiểm tra độ duỗi tay của 11 thú ở 5 mức lực, vị trí tay cầm và hướng quăng phao. Có thử ngắt động tác khi vừa quăng, lúc chờ và khi cá cắn.
- Chromium với SwiftShader đã chạy chuỗi thao tác kéo, đặt lại hướng, đổi ánh sáng và mùa, câu cá và đi qua đủ chín cửa rồi trở về. Bài thử điều khiển chạy theo đồng hồ mô phỏng và bỏ qua khung vẽ giữa các mốc kiểm tra.
- `tools/venues.py` đã kiểm tra cả chín trò trên Chromium ở 780 × 1688 và 1688 × 780. Cả 18 lượt dựng hình đều không có lỗi WebGL hoặc mất ngữ cảnh. Bản HTML đóng gói cũng đã mở được khi trình duyệt ngoại tuyến.
- Chưa đo tốc độ khung hình, nhiệt độ hoặc mức dùng bộ nhớ trên iPhone thật. Khi camera nhìn xuyên qua vị trí một công trình, vật đó có thể che kín nhân vật cho tới khi người chơi xoay góc nhìn.

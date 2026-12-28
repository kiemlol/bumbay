# Trại Hồ Thông

Chọn **Bản đồ → Câu cá** hoặc đi vào nhà Câu cá ở Phố Hội. Trại dùng nhân vật đang chọn và trang phục đã lưu. Ở đây bạn có thể ở lại bao lâu tùy thích. Hoạt động câu nhanh ở bờ sông trong thị trấn vẫn hoạt động riêng.

![Buổi sáng tại trại](camp.jpg)

## Câu con đầu tiên

1. Chọn **Tới bờ** để đi ra cầu gỗ. Cũng có thể tự đi dọc bãi cát bằng cần ảo hoặc WASD. Vuốt vùng trống để xoay góc nhìn. Đi sang trái để đến bãi đá hoặc sang phải để tới đầm sen.
2. Giữ **Giữ để ném** hoặc **J**. Rê ngang trên nút hoặc nhấn A, D để chỉnh hướng. Vòng vàng cho biết chỗ phao sẽ rơi. Khi thanh lực đạt khoảng 80%, nhả để ném ra lòng hồ.
3. Chờ phao chúi xuống và hiện **!**. Nhấn giữ ngay để giật và thu dây. Nhả khi kim sức căng tới vùng vàng, giữ lại khi kim vào vùng xanh. Thanh dưới cho biết đã kéo được bao xa. Khi cá vùng, sức căng có thể tăng dù bạn đã nhả.
4. Nếu giật sớm, chậm tay, đứt hoặc chùng dây, hãy thử lại. Có thể bấm **Cất cần** bất cứ lúc nào trong khi câu. Sau khi bắt cá, nhấn **Câu tiếp** để đi tiếp hoặc chọn lại chỗ.
5. Mở **Sổ cá** bằng B hoặc **Đổi cần** bằng R. Kéo để xoay mẫu, dùng mũi tên để xem mẫu tiếp theo. H mở hướng dẫn. Esc đóng bảng, cất cần hoặc rời trại.

[Ngắm phao](camp-aim.jpg) · [Thu dây](camp-pull.jpg) · [Một mẻ câu ban đêm](camp-prize.jpg) · [Ánh đèn trại](camp-night.jpg)

## Cá và môi trường

Một ngày trong trại kéo dài 3 phút chơi. Mỗi buổi kéo dài 45 giây, thời tiết thay đổi sau 67 giây nên cùng một địa điểm có thể cho trải nghiệm khác vào ngày sau. Chỗ thả phao quyết định các loài có thể cắn. Đúng buổi và thời tiết tăng xác suất, không phải điều kiện bắt buộc.

| Loài | Độ hiếm | Nơi thả phao | Thời điểm thuận lợi |
| --- | --- | --- | --- |
| Diếc quýt | Thường | Bờ cát, đầm sen | Ngày trong |
| Trích bạc hà | Thường | Bãi đá, lòng hồ | Bình minh có sương |
| Cá bướm đào | Ít gặp | Đầm sen, bờ cát | Hoàng hôn trời trong |
| Hồi đốm son | Ít gặp | Bãi đá, lòng hồ | Bình minh có mưa |
| Cá buồm lam | Hiếm | Lòng hồ | Ngày trong |
| Cá đèn mơ | Hiếm | Đầm sen, bãi đá | Đêm có sương |
| Koi lụa trăng | Hiếm | Bờ cát, đầm sen | Hoàng hôn có mưa |
| Sư tử san hô | Siêu hiếm | Bãi đá | Ngày mưa |
| Phượng cực quang | Siêu hiếm | Đầm sen | Đêm có sương |
| Long ngư thiên hà | Huyền thoại | Lòng hồ | Đêm mưa |

![Mười loài cá do Bump Bay tạo hình](specimens.jpg)

Sổ lưu số lần câu được và chiều dài, cân nặng của con dài nhất từng loài trên trình duyệt này. Xóa dữ liệu trang hoặc chuyển thiết bị có thể làm mất kỷ lục.

## Bộ cần

![Bốn cần câu](tackle.jpg)

- **Trúc ngọc** có tầm 11 m, dễ kiểm soát sức căng cho lần câu đầu.
- **Cánh chuồn** vươn tới 16 m, phù hợp khi muốn câu xa bờ.
- **Thủy triều** có tầm 13 m, tăng tốc độ thu dây 26%.
- **Nhật thực** có tầm 13,5 m, tăng khả năng gặp nhóm từ hiếm trở lên.

## Dựng lại và kiểm tra

- `src/camp/lake.js` xử lý mặt nước, bờ, tầm ném, địa điểm, xác suất, thời tiết, thời điểm giật, sức căng, độ chùng và kỷ lục. Vòng lặp chạy với bước 1/90 giây. Dao động của phao và bóng cá dùng cùng điểm trên dây.
- `src/camp/trail.js` dựng trại. `aquarium.js` tạo biên dạng thân cá, mang, vảy và tia vây theo loài. Mỗi mẫu cá dùng một lưới có chỉ số và chuyển động vây theo shader. `tackle.js` cung cấp bốn bộ cần và các đoạn uốn cho `src/angling.js`.
- `npm run models:camp` xuất mười cá và bốn cần sang `dist/Ho-Thong.glb` để nhập vào Blender. Tệp này chứa hình học với màu đỉnh. Hiệu ứng nước, ánh vảy và chuyển động nằm trong game. Chạy lệnh sau khi build vì Vite dọn thư mục dist.
- `node --test tests/camp.test.js` kiểm tra địa điểm, đường dây, các cách tuột cá, mười loài với bốn cần, lưu kỷ lục và lưới. Dùng `npm test` để chạy cả bộ. Trên Chromium với SwiftShader đã kiểm tra vào từ bản đồ, dùng nút cảm ứng, bàn phím, câu xong quay về và xem vật phẩm ở khung dọc lẫn ngang. Cảnh khoe Long ngư dùng giá trị ngẫu nhiên cố định trong bài thử để quan sát vây và đuôi. Trong game việc gặp cá phụ thuộc xác suất.

## Tham khảo

Đối chiếu ba video người chơi cung cấp về vùng nước theo mùa, báo cá cắn, giữ và nhả tời cùng màn xem thành quả. Các nguồn công khai gồm thông báo [Autumn Cabin](https://store.steampowered.com/news/app/1260320/view/1811138915454428), [mùa đông](https://store.steampowered.com/news/app/1260320/view/1819386365090020), [mùa xuân](https://store.steampowered.com/news/app/1260320/view/1824459501606287) và [sổ cá cộng đồng](https://steamcommunity.com/sharedfiles/filedetails/?id=3667347175). Trại, loài cá, cần, thông số và giao diện do Bump Bay xây dựng riêng.

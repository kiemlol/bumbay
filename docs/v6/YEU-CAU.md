Hãy nâng cấp toàn diện hệ thống rig, animation, chuyển động và vật lý nhân vật của Bump Bay – Đại tiệc trên biển, lấy cảm giác mềm mại, đàn hồi, dẻo dai và có trọng lượng của Party Animals làm tham khảo.

Mục tiêu: Nhân vật phải đem lại cảm giác như thú nhồi bông sống, biết giữ thăng bằng, chịu quán tính, biến dạng mềm và phản ứng tự nhiên với môi trường, người chơi khác và các lực tác động trong gameplay.

Lưu ý quan trọng: Ngoại hình model hiện tại đã đạt yêu cầu. Giữ nguyên thiết kế, tỷ lệ, đường nét, màu sắc, texture, chất liệu và phụ kiện của Bơ, Mây, Mè và Bắp. Không thiết kế lại ngoại hình. Chỉ bổ sung hoặc điều chỉnh hệ thống rig và biến dạng phục vụ chuyển động.

1. Nâng cấp bộ xương và rig trong Blender

* Kiểm tra source mới nhất, bao gồm cả các thay đổi chưa phát hành trước khi triển khai.
* Xây dựng bộ xương phù hợp với cấu trúc từng nhân vật, có đủ điểm uốn ở thân, cổ, tay, chân, tai và đuôi (nếu có).
* Giữ bề mặt cơ thể liền mạch khi chuyển động, không lộ các khớp cứng, không tạo cảm giác các hình khối ghép lại.
* Tinh chỉnh weight paint để chuyển động giữa các bộ phận được chuyển tiếp mềm mại.
* Giữ chân ngắn, tròn, liền khối như thiết kế hiện tại. Bộ xương có thể có khớp bên trong nhưng không được làm xuất hiện đầu gối, bàn chân hay các đường gấp cứng bên ngoài.
* Bổ sung corrective shape keys/morph targets nếu cần để hỗ trợ nén bụng, uốn thân, co giãn và xử lý các tư thế khó.
* Hạn chế mất thể tích, méo hình, xuyên mesh và lỗi phụ kiện khi chuyển động mạnh.

2. Xây dựng hệ thống Active Ragdoll

Triển khai hệ thống điều khiển kết hợp hoạt ảnh mục tiêu với bộ xương vật lý theo thời gian thực.

* Sử dụng các rigid body và khớp vật lý phù hợp với từng bộ phận.
* Các khớp có giới hạn chuyển động, độ cứng, lực phục hồi, giảm chấn và lực điều khiển riêng.
* Nhân vật cố gắng duy trì tư thế mong muốn nhưng vẫn chịu ảnh hưởng của trọng lực, quán tính, ma sát và lực bên ngoài.
* Phân bố khối lượng, trọng tâm và quán tính hợp lý giữa đầu, thân, tay chân; tránh cảm giác không có trọng lượng.
* Nhân vật biết nghiêng người, điều chỉnh tư thế, bước chống đỡ khi mất cân bằng và tự phục hồi khi lực tác động không quá mạnh.
* Khi bị đánh mạnh, choáng hoặc ngã, nhân vật chuyển sang chế độ ragdoll phù hợp. Khi phục hồi, chuyển mượt về trạng thái đứng và điều khiển bình thường.
* Hạn chế rung giật, xuyên vật thể, khớp bị kéo rời và hiện tượng vật lý phát sinh lực bất thường.
* Collider phải phù hợp với hình thể và chuyển động của nhân vật.

Không được chỉ dùng một đoạn animation ngã cố định rồi gọi đó là Active Ragdoll.

3. Hệ thống đàn hồi, độ dẻo và biến dạng mềm

Kết hợp nhiều kỹ thuật để tạo cảm giác thú nhồi bông sống:

Squash & Stretch

* Cơ thể nén nhẹ khi chịu lực hoặc tiếp đất, giãn nhẹ khi bật nhảy hoặc chuyển động mạnh.
* Sau biến dạng, cơ thể phục hồi hình dáng ban đầu.
* Duy trì thể tích thị giác hợp lý, tránh biến dạng quá mức.

Spring & Damping

* Tạo độ trễ và độ nảy bằng hệ thống lò xo, giảm chấn.
* Khi nhân vật đột ngột dừng, đổi hướng hoặc bị tác động, các bộ phận chuyển động tiếp một chút theo quán tính rồi dần ổn định.
* Điều chỉnh độ đàn hồi riêng cho thân, bụng, đầu và tay chân.

Secondary Motion

* Bụng, má, tai, đuôi và những phần mềm phù hợp với từng nhân vật phản ứng trễ theo chuyển động chính.
* Chuyển động phụ phải liên quan đến vận tốc, gia tốc và lực tác động thực tế, không lắc hoặc nhún liên tục một cách máy móc.

Biến dạng khi va chạm

* Cường độ biến dạng phụ thuộc vào vị trí, hướng và độ mạnh của lực.
* Khi va vào mặt đất, tường, đồ vật hoặc nhân vật khác, cơ thể có thể nén nhẹ ở vùng tiếp xúc rồi đàn hồi trở lại.
* Giữ độ mềm vừa phải như thú bông, không biến nhân vật thành thạch nhão hoặc cao su co giãn vô hạn.

4. Nâng cấp toàn bộ hoạt ảnh

Idle

* Thở nhẹ, nhún tự nhiên, chuyển trọng tâm.
* Có những chuyển động phụ nhỏ của đầu, thân và tay chân.

Đi bộ và chạy

* Bước chân phù hợp tốc độ di chuyển.
* Chân bám mặt đất, hạn chế trượt chân.
* Tay vung luân phiên, thân nghiêng nhẹ và bụng nhún theo nhịp bước.
* Đầu và các bộ phận mềm có độ trễ theo quán tính.
* Tăng tốc, giảm tốc và đổi hướng phải liên tục, tự nhiên, không chuyển tư thế đột ngột.

Tấn công

* Lấy đà bằng cả cơ thể, chuyển trọng tâm, xoay thân và vai trước khi vung tay.
* Cú đánh có quán tính, sức nặng và phản lực.
* Sau khi đánh, nhân vật có thể hơi mất thăng bằng hoặc văng theo đà tùy tình huống.
* Người bị đánh phản ứng theo vị trí và hướng trúng đòn, không chỉ phát cùng một animation.
* Giữ lựa chọn không xuất hiện găng đỏ ở cú đánh đầu tiên.

Nhảy

* Hạ trọng tâm, nén cơ thể trước khi bật.
* Duỗi người nhẹ khi rời mặt đất.
* Tay chân chuyển động tự nhiên trong không trung.
* Khi tiếp đất, cơ thể và chân hấp thụ lực, nén xuống, nảy nhẹ rồi ổn định.

Bị đánh bay

* Vận tốc và hướng bay phụ thuộc lực thực tế.
* Cơ thể có thể xoay, lăn và văng tay chân tự nhiên.
* Khi tiếp xúc mặt đất hoặc vật thể, phản ứng bằng vật lý thay vì dừng đột ngột.

Bế, kéo, giữ và ném

* Xây dựng cơ chế nắm tại điểm tiếp xúc bằng khớp vật lý phù hợp.
* Nhân vật bị bế phải có trọng lượng; thân, đầu và chân thõng xuống và đung đưa.
* Người đang bế có sự thay đổi trọng tâm và tư thế theo tải trọng.
* Giới hạn lực nắm để tránh kéo rời hoặc xuyên cơ thể.
* Khi thả hoặc ném, nhân vật được giải phóng đúng thời điểm và kế thừa vận tốc phù hợp.

Va chạm, loạng choạng và ngã

* Phản ứng khác nhau theo hướng, vị trí và cường độ va chạm.
* Có khả năng chống đỡ, bước lùi, nghiêng người hoặc ngã hoàn toàn.
* Khi nằm trên mặt đất, các bộ phận vẫn chịu trọng lực và tiếp xúc hợp lý.
* Tự đứng lên với chuyển động có trọng lượng, không bật tức thì về tư thế đứng.

Ngồi, đứng lên và các hoạt ảnh tương tác hiện có

* Cơ thể nén nhẹ khi ngồi, chân mềm và buông tự nhiên.
* Động tác đứng lên có chuyển trọng tâm và lực đẩy.
* Áp dụng cùng nguyên tắc mềm mại, đàn hồi vào các hoạt ảnh câu cá, sử dụng đồ vật và tương tác trong minigame.

5. Tích hợp animation với vật lý thực tế

* Sử dụng animation làm tư thế mục tiêu, sau đó để hệ thống vật lý điều chỉnh phản ứng của bộ xương theo tình huống.
* Phối hợp IK, khóa điểm tiếp xúc chân/tay, animation blending và bộ điều khiển khớp.
* Điều chỉnh mức ảnh hưởng của vật lý theo từng trạng thái: đứng, chạy, tấn công, nhảy, giữ vật, bị đánh, ngã và phục hồi.
* Giữ đồng bộ giữa mesh, collider, bộ xương và logic gameplay.
* Tùy theo kiến trúc hiện tại của dự án, lựa chọn engine hoặc phương pháp vật lý phù hợp. Không thay toàn bộ engine nếu hệ thống hiện tại có thể đáp ứng yêu cầu.

6. Tối ưu hiệu năng

Bump Bay là game web cần chạy mượt trên điện thoại.

* Ưu tiên rigid body, khớp vật lý kết hợp skinning, morph targets và các biến dạng mesh nhẹ, thay vì mô phỏng soft body toàn bộ hàng nghìn đỉnh mesh theo thời gian thực.
* Sử dụng timestep vật lý ổn định, nội suy hình ảnh và giới hạn lực hợp lý.
* Tối ưu collider, số lượng khớp, số bước tính vật lý và chuyển động phụ.
* Có thể giảm chi tiết mô phỏng đối với nhân vật ở xa, nhưng không được làm sai logic va chạm và gameplay.
* Kiểm tra hiệu năng khi nhiều nhân vật cùng hoạt động, va chạm, đánh nhau hoặc bế nhau.
* Không đánh đổi chất lượng ngoại hình đã đạt được để lấy hiệu năng.
* Giữ nguyên giao diện, minigame, bố cục, phong cảnh và các tính năng hiện có ở cả chế độ dọc lẫn ngang.

7. Quy trình phát triển và kiểm thử

* Hoàn thiện Bắp trước như một mẫu chuẩn, kiểm tra ngay trong gameplay thực tế chứ không chỉ trong Blender.
* Đánh giá từ trước, sau, hai bên, góc máy thấp và góc nhìn gameplay thông thường.
* Kiểm thử đi, chạy, dừng, đổi hướng, đánh, nhảy, tiếp đất, ngã, đứng dậy, bế, kéo, thả và ném.
* Thử các va chạm với hướng và cường độ lực khác nhau để chứng minh phản ứng không chỉ là animation lặp lại.
* Kiểm tra độ mềm, trọng lượng, sự thăng bằng, điểm tiếp xúc, độ nảy và thời gian ổn định.
* Sau khi mẫu chuẩn đạt chất lượng, áp dụng hệ thống chung cho Bơ, Mây và Mè, tinh chỉnh phù hợp với cấu trúc từng nhân vật.
* Kiểm tra lỗi xuyên mesh, phụ kiện, trượt chân, rung giật, biến dạng quá mức, kẹt khớp và chuyển trạng thái.
* So sánh hiệu năng trước và sau nâng cấp. Ghi rõ kết quả thực tế và những gì chưa kiểm chứng trên iPhone thật.
* Thực hiện toàn bộ nhiệm vụ trực tiếp trong phiên Codex hiện tại, không sử dụng sub-agent. Tự triển khai, kiểm thử, rà soát và khắc phục các thiếu sót trước khi bàn giao.

8. Bàn giao

Bàn giao model Blender chỉnh sửa được, rig, animation, GLB và mã hệ thống vật lý đã tích hợp đầy đủ vào game. Lưu thay đổi ở bản riêng và đưa lên preview riêng tư để kiểm thử, không ghi đè bản chính khi chưa được duyệt.

Tài liệu tham khảo kỹ thuật:

* https://store.steampowered.com/app/1260320/Party_Animals/
* https://procv.site/city
* https://docs.blender.org/manual/en/5.0/modeling/modifiers/deform/armature.html (https://docs.blender.org/manual/en/5.0/modeling/modifiers/deform/armature.html?utm_source=chatgpt.com)
* https://www.rapier.rs/docs/user_guides/javascript/joints/ (https://www.rapier.rs/docs/user_guides/javascript/joints/?utm_source=chatgpt.com)

Yêu cầu chất lượng cuối cùng: Giữ nguyên ngoại hình nhân vật hiện tại nhưng nâng cấp toàn bộ cách chúng chuyển động, tương tác và phản ứng với thế giới. Nhân vật phải có độ mềm, độ dẻo, độ đàn hồi, trọng lượng và quán tính thuyết phục tương tự cảm giác của Party Animals, đồng thời giữ phong cách riêng của Bump Bay. Không làm qua loa bằng cách chỉ thêm hiệu ứng lắc, nhún hoặc ragdoll giả lập. Hãy hoàn thiện thành một hệ thống có thể sử dụng thực sự trong gameplay.

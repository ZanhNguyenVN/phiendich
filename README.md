# Phiên Dịch — app Android

App trợ lý phiên dịch giọng nói cá nhân.

- Nói tiếng Việt → dịch cùng lúc sang 20 ngôn ngữ, có phiên âm (pinyin, romaji…)
- Chế độ "Người kia nói": nghe người đối diện và dịch sang tiếng Việt
- Đọc to bằng giọng có sẵn của Android, chọn giọng riêng cho từng ngôn ngữ
- Câu giao tiếp theo chủ đề (game, sân bay, khách sạn, nhà hàng, khẩn cấp…)
- Từ điển game Vương Giả Vạn Tượng Kỳ: 6 phe, 21 kỳ thủ, 85 tướng, thuật ngữ (Trung · Việt · Anh)
- Lịch sử 50 câu gần nhất

## Tải về

Mở **Releases** ở cột bên phải trang này, tải `PhienDich.apk` về điện thoại rồi mở để cài.
Lần đầu Android sẽ hỏi cho phép cài app từ nguồn này — chọn Cho phép.

## Cách app được đóng gói

Mỗi lần mã được đẩy lên nhánh `main`, GitHub Actions (`.github/workflows/build.yml`) tự build file APK và tạo một Release mới.

## Ghi chú

- Dịch dùng dịch vụ miễn phí của Google Dịch (không chính thức), dự phòng MyMemory. Có thể bị giới hạn nếu dùng quá nhiều.
- Nghe giọng nói dùng dịch vụ nhận giọng nói của Google trên máy (cần app Google).
- Số liệu tướng và kỳ thủ lấy từ các trang tra cứu của người chơi (wxqwiki.com, sovipai.com).

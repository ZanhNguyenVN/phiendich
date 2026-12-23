# Đồ nghề chạy thử trên máy tính

Các script dựng app trong Chrome (Playwright) với plugin Android giả, để chụp màn hình mà không cần điện thoại. Cần: Python 3, `pip install playwright`, Chrome hoặc Chromium (đường dẫn đặt qua biến `CHROME`, mặc định `/usr/bin/google-chrome`), ffmpeg. Ảnh lưu vào thư mục đang đứng.

| Script | Làm gì | Chạy |
|---|---|---|
| `game_look.py` | Mục Game. Chế độ: `news` (Mới cập nhật), `guide` (Đội hình mới S2), `dz` (Cuồng triều kim cương), `rk` (Xếp hạng), `tips` (Mẹo), hoặc `all` | `python3 tools/dev/game_look.py 390 guide` (390 là chiều ngang màn hình) |
| `vs_look.py` | Màn Dịch video với plugin giả (thẻ bài, phụ đề có sẵn, khung không đổi). Cần video thử ở `/tmp/vst/vs-test.mp4`: vào `/tmp/vst` rồi chạy `python3 <kho>/scripts/make-video-test.py` (script ghi `vs-test.mp4` vào thư mục đang đứng) | `python3 tools/dev/vs_look.py 390` |
| `make_scene.py` | Dựng cảnh 16 giây giống video hướng dẫn đội hình: tiêu đề + logo, thẻ tướng, viên nhãn màu, thẻ bài có mô tả 2 dòng, chữ dọc, thanh menu, phụ đề vàng | `python3 -I tools/dev/make_scene.py /tmp/scene.mp4` |
| `ocr_frames.py` | Đọc chữ một video giống cách app làm (mỗi giây một khung, bỏ khung không đổi, lấy màu nền và chỗ trống quanh chữ). Dùng RapidOCR thay ML Kit: `pip install rapidocr-onnxruntime` | `python3 -I tools/dev/ocr_frames.py video.mp4 ocr.json 1000` |
| `look_real.py` | Đưa kết quả `ocr_frames.py` vào màn Dịch video, dịch giả theo bảng zh→vi, chụp khung xem thử ở các giây chỉ định. `MINH=0.02` để tính cả chữ nhỏ | `python3 tools/dev/look_real.py ocr.json video.mp4 tools/dev/fixtures/tr-scene.json out/ 2.6,9.0` |

`fixtures/`: `news.json` (mẫu cho Mới cập nhật), `tr-scene.json` (bản dịch giả cho cảnh dựng). `fixtures/cache/` giữ file thẻ chính thức tải từ game.gtimg.cn lần đầu, không đưa vào git.

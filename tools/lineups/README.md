# Số liệu đội hình

`build.py` dựng số liệu đội hình của app (`www/wxq/lineups.js` và `data/lineups.json`, bản app tải qua mạng) từ một bản đọc DataWXQ.

```
python3 tools/lineups/build.py tools/lineups/in/raw.json --at 2026-12-13
```

- `in/raw.json`: bản đọc trang đội hình (khoá `list`, `det`, `eq`, `ks`, `kd`). Thư mục `in/` không đưa lên GitHub.
- `in/k2.txt`, `in/k2top3.txt`, `in/hs2.txt` (không bắt buộc): bảng kỳ thủ và tướng; thiếu thì giữ bảng đang có.
- `vn_add.json`: tên tiếng Việt thêm vào (tướng, trang bị, bí kỹ...).
- Ghi chú kỳ thủ, tên tiếng Việt và mã đội hình lấy từ `www/wxq/lineups.js` hiện có.

App kiểm tra `data/lineups-ver.json` khoảng 6 giờ một lần; `rev` mới hơn thì tải `data/lineups.json`, không cần cài lại.

**Lưu ý về quyền dùng số liệu:** trang www.datawxq.com/developers ghi rằng số liệu của DataWXQ chỉ được dùng trong các dự án đã được họ cấp quyền (miễn phí cho người chơi, ghi rõ nguồn) và không được dùng cho dự án chưa được phép. Chỉ đọc và đưa số liệu mới lên sau khi đã được DataWXQ đồng ý.

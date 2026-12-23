# Bàn giao dự án Phiên Dịch

Tài liệu cho người (hoặc AI) làm tiếp dự án. Đọc hết file này trước khi sửa gì.
Cập nhật lần cuối: 23/12/2026, ứng với bản app v1.0.97.

## 1. Dự án gồm gì

Chủ dự án: tài khoản GitHub `ZanhNguyenVN`. Chủ dự án nói tiếng Việt và quen cách xưng "ông / tui" trong chat.

Dự án có hai phần tách riêng:

| Phần | Ở đâu | Ghi chú |
|---|---|---|
| Trang web "Trợ lý phiên dịch" | Một trang (artifact) trên claude.ai, trong tài khoản của chủ dự án | Mã nguồn đầy đủ là file `Tro ly phien dich - ma nguon.html`, chủ dự án gửi kèm. Trang này dùng `claude.use('dictation' / 'tts' / 'sample')` nên chỉ chạy trong Claude. |
| App Android "Phiên Dịch" | Kho này: https://github.com/ZanhNguyenVN/phiendich (công khai) | Capacitor 8. Mọi thứ dưới đây nói về phần này. |

Link tải bản mới nhất (luôn trỏ tới bản phát hành cuối):
https://github.com/ZanhNguyenVN/phiendich/releases/latest/download/PhienDich.apk

## 2. Thỏa thuận với chủ dự án (phải giữ)

1. **Không sửa, không ghi đè trang web "Trợ lý phiên dịch".** App Android là phần mới, làm riêng. Chủ dự án dặn: "phần app mới này đừng ghi đè lên cái mình đang làm".
2. **Phần micro, nghe nói chính** (màn Dịch) giữ nguyên như bản v1.0.24. Không viết lại.
3. **Không giả User-Agent, không né giới hạn truy cập** của trang nào. Trang nào chặn thì báo lại, không tìm đường vòng.
4. **Nội dung phải đúng và trung lập**, có ghi nguồn. Thông tin game viết lại bằng lời của mình, không chép nguyên văn.
5. **DataWXQ (www.datawxq.com):**
   - Trang dành cho nhà phát triển của họ ghi chỉ những dự án được họ cho phép mới được dùng dữ liệu.
   - Bản số liệu đội hình ngày 13/12/2026 (`data/lineups.json`) được giữ lại theo quyết định của chủ dự án, có ghi nguồn DataWXQ.
   - Ngày 23/12 chủ dự án đã gửi thư xin phép (tiếng Trung và tiếng Anh). Có một thư trả lời được dán vào chat nhưng chưa xác minh được người gửi. Chỉ làm tiếp khi có bằng chứng thư đến từ kênh chính thức của DataWXQ (ví dụ ảnh chụp thấy địa chỉ người gửi).
   - Nếu được phép: chỉ để trong kho phần đã xử lý mà app cần hiển thị (như `data/lineups.json` hiện nay); file gốc tải từ DataWXQ để trong `tools/lineups/in/`, thư mục này không đưa lên git. Ghi nguồn và link DataWXQ, cập nhật khoảng 1 lần mỗi ngày.
   - Không chép phần "Cơ sở dữ liệu" (mẹo do cộng đồng DataWXQ viết).
6. **Việc chạy tự động mới, hoặc việc tự ghi vào kho**, phải được chủ dự án đồng ý rõ ràng. Đã đồng ý: `data-official.yml`, `tips.yml`.
7. **Khi chủ dự án hỏi thì trả lời trước, rồi mới làm.**
8. **Không tạo issue hay mẹo thử nghiệm trong kho thật.**
9. Sở thích của chủ dự án:
   - Tìm tin thì lấy cả báo quốc tế và báo Trung Quốc, không chỉ báo Việt.
   - Làm phụ đề video game Vạn Tượng Kỳ thì không cần dịch chữ quá nhỏ, và tránh từ dễ bị TikTok chặn.

## 3. Thư mục và file chính

```
www/                 giao diện app (HTML/JS), đóng vào APK
  index.html         toàn bộ màn hình và CSS
  app.js             màn Dịch, Câu mẫu, khung chung
  holidays.js, lunar.js   màn Lịch (âm lịch, ngày lễ)
  wclock.js          Giờ thế giới;  card.js, ocrpic.js: Quét chữ / danh thiếp
  vsub.js            Dịch video (toàn bộ phần JS)
  vsub-names.js      tên tướng, trang bị… Trung → Việt (tạo lúc build bởi tools/vsub/names.js)
  vsub-vocab.js      từ vựng game tự soạn: VSUB_ALIASES, VSUB_TERMS, VSUB_PATTERNS
  vsub-pinyin.js     cách đọc pinyin để sửa tên nghe nhầm (tools/vsub/pinyin.py tạo)
  fonts/             DejaVu Sans Bold (phụ đề) + giấy phép
  wxq/cards.js       mục Game (Vạn Tượng Kỳ): đội hình, xếp hạng, tướng, mẹo, tin cập nhật…
  wxq/vi.js, lineups.js, s2changes.js   dữ liệu tiếng Việt và bản đội hình đóng sẵn
native/              plugin Android (Java), được chép vào android/ khi build
  VideoSubPlugin.java  Dịch video: mở video, đọc chữ (ML Kit), nghe, vẽ phụ đề, xuất video (media3)
  VideoSubService.java dịch vụ chạy nền khi xuất video
  OfflineAsr.java      nghe tiếng Trung không cần mạng (sherpa-onnx, mô hình Paraformer)
  OcrPlugin.java       Quét chữ
  MainActivity.java
scripts/
  patch-android.js   chép native/ vào android/, sửa gradle (ML Kit, media3, sherpa-onnx AAR…), manifest
  unit-test.js       kiểm tra JS (chạy: node scripts/unit-test.js)
  cdp-test.js, emu-test.sh   kiểm tra trên máy ảo Android trong CI
  make-video-test.py video thử cho máy ảo (thẻ bài, phụ đề có sẵn)
tools/
  official/snap.mjs  so dữ liệu thẻ chính thức của game, ghi data/official/changes.json
  tips/apply.mjs     đăng mẹo từ issue vào data/tips.json
  vsub/names.js, pinyin.py   tạo bảng tên và pinyin cho Dịch video
  lineups/           công cụ dựng data/lineups.json từ file DataWXQ để trong lineups/in/ (không lên git; xem mục 2.5 trước khi dùng)
  dev/               đồ nghề chạy thử trên máy tính, xem tools/dev/README.md
data/                dữ liệu app tải qua mạng (không cần cài lại app)
  lineups.json       bảng số liệu đội hình DataWXQ 13/12
  guides.json        "Đội hình mới mùa S2" tổng hợp từ trang chính thức và bài hướng dẫn, viết tay
  official/changes.json  thay đổi thẻ chính thức (job tự động ghi)
  official/notes.json    "Thông báo cập nhật của game", tóm tắt tay
  official/last.json     bản sao để so lần sau
  tips.json          mục Mẹo
.github/workflows/   build.yml, data-official.yml, tips.yml
signing/debug.keystore   khóa ký APK (xem mục 9)
```

`android/` không có trong kho: CI tạo bằng `npx cap add android` rồi `scripts/patch-android.js` sửa.

Màn hình của app (thanh dưới): Dịch (`tr`), Câu mẫu (`ph`), Lịch (`cal`), Game (`gm`), Công việc (`wk`: Quét chữ, Giờ thế giới, Ghi chú nói, Dịch video).

## 4. Build và ra bản mới

- **Đẩy lên `main`** → workflow `Build APK` (`build.yml`) chạy:
  1. cài gói, tạo `www/vsub-names.js` từ dữ liệu chính thức;
  2. chạy `node scripts/unit-test.js`;
  3. `npx cap add android`, tải `sherpa-onnx.aar`, chạy `patch-android.js`, build APK;
  4. phát hành bản `v1.0.N` (N là số lần chạy), file `PhienDich.apk`;
  5. chạy thử trên máy ảo Android (`emulator-test`), ảnh chụp đẩy lên nhánh `ci-shots`.
- Đẩy file chỉ trong `data/**`, `tools/**`, `www/wxq/lineups.js`, `.github/workflows/data-*.yml` thì **không** build APK.
- Muốn đẩy mà không build, thêm `[skip ci]` vào lời commit.
- **Nhánh thử `vsub`**: đẩy lên đó rồi chạy tay, không phát hành:
  `gh api -X POST repos/ZanhNguyenVN/phiendich/actions/workflows/build.yml/dispatches -f ref=vsub`
  Xong thì gộp vào `main` để ra bản.
- Đọc kết quả máy ảo: lấy log của job `emulator-test` (`gh api repos/ZanhNguyenVN/phiendich/actions/jobs/<id>/logs`) rồi tìm các dòng `RESULT` và `APP-CRASH`. Ảnh: `git fetch origin ci-shots` rồi `git show origin/ci-shots:<tên file>.png` (ví dụ `09e-video-moi-5s.png` là khung hình video xuất ra).
- Lỗi hay gặp: Maven Central trả 429 lúc build → chờ một lúc rồi chạy lại job lỗi (`rerun-failed-jobs`).

## 5. Dữ liệu tự cập nhật

| Phần trong app | Nguồn | Cách cập nhật |
|---|---|---|
| Mới cập nhật (thẻ chính thức) | file thẻ của game trên game.gtimg.cn | `data-official.yml`, 8:17 và 16:41 giờ Việt Nam, có thử lại 4 lần khi máy chủ không trả lời |
| Thông báo cập nhật của game | thông báo chính thức (TapTap…) | viết tay vào `data/official/notes.json` |
| Đội hình mới mùa S2 | trang chính thức wxq.qq.com + bài hướng dẫn công khai | viết tay vào `data/guides.json`, ghi nguồn từng đội. Gợi ý đội hình chính thức: https://wxq.qq.com/cp/a20260707sfgw/teamlist.html (bấm 查看详情 để đọc bài). Trường `code` là mã nhập vào game, `by` là người viết |
| Mẹo | issue dạng "Mẹo" trong kho | `tips.yml`: mẹo của chủ kho tự đăng; của người khác cần nhãn `duyet`; nhãn `go` để gỡ |
| Bảng số liệu đội hình | DataWXQ bản 13/12 | **không cập nhật** (xem mục 2.5) |

App đọc các file trên qua raw.githubusercontent.com (dự phòng cdn.jsdelivr.net) và giữ bản đã tải 3 tiếng, nên sửa dữ liệu thì tối đa 3 tiếng sau app mới thấy.

## 6. Dịch video (phần phức tạp nhất)

Luồng xử lý:
1. **Mở video** (`pick`/`open`/`info`).
2. **Nghe** (`listen`): mặc định bằng sherpa-onnx Paraformer-zh-small chạy trên máy. Mô hình khoảng 82 MB, tải lần đầu từ Hugging Face (`csukuangfj/sherpa-onnx-paraformer-zh-small-2024-03-09`). Dự phòng bằng nhận dạng giọng của Google.
3. **Đọc chữ** (`analyze` → `readFrames`): ML Kit tiếng Trung, mỗi giây một khung hình. Khung không đổi thì bỏ qua (`same:1`). Mỗi dòng có dạng `[x, y, w, h, chữ, màu nền, màu chữ, nền trơn, độ tin, mép trái chỗ trống, mép phải chỗ trống]`. Dòng bị gộp qua khoảng trống rộng được tách ra (`pieces()`).
4. **JS (`vsub.js`)**:
   - `framePieces` cắt logo giữ nguyên (ví dụ `暗藏玄G = -` trong Từ vựng), gộp đoạn nhiều dòng, đánh dấu chữ dọc;
   - `tracks` theo dõi chữ qua các khung (chữ đang bay thì không theo), `dedupe` bỏ bản đọc trùng;
   - `subBand` tìm phụ đề có sẵn trong video. Có từ 6 dòng phụ đề sẵn thì bỏ hết câu nghe được;
   - dịch bằng từ vựng (`prep`) rồi dịch máy, có bộ nhớ đệm.
5. **Bố cục** (`fitBox`): nhãn phủ đúng khung gốc bằng màu của nó, dùng cả phần nền trống. Một dòng là chính. Tiêu đề viết hoa, giữ mép trái. Phụ đề một dòng, cỡ bằng chữ Trung. Font DejaVu Sans Bold.
6. **Vẽ và xuất** (`render`, `SubOverlay`): khung nhãn vẽ **cạnh sắc**. Cạnh mềm hay khử răng cưa bị viền tối khi media3 ghép lớp phủ vào video.
7. **"Dịch hay hơn bằng Claude"**: app chép sẵn yêu cầu (kèm từ vựng, các dòng [Lời]/[Chữ]/[Chữ lớn]), mở app Claude, người dùng dán câu trả lời về, `parseReply` đọc. Muốn bản dịch hay như video mẫu thì phải qua bước này.

Video mẫu chủ dự án thích: phụ đề vàng trên nền tối, chữ Việt nằm gọn đúng chỗ chữ Trung, nhỏ gọn, không che video.

## 7. Chạy thử trên máy tính

- `node scripts/unit-test.js`: phải in toàn PASS. Thêm test khi sửa `vsub.js` hoặc mục Game.
- `tools/dev/`: các script dựng app trong Chrome với plugin giả để chụp màn hình. Xem `tools/dev/README.md`.

## 8. Lịch sử gần đây

| Bản | Thay đổi chính |
|---|---|
| 1.0.79 | Dịch video: từ vựng game, bước dịch bằng Claude, nghe không cần mạng, sửa tên nghe nhầm theo pinyin |
| 1.0.81 | Game: mục Cuồng triều kim cương |
| 1.0.83 | Game: Xếp hạng, bảng kim cương chi tiết, mục Mẹo |
| 1.0.85 | Dịch video: nhận ra phụ đề có sẵn, thanh nút cố định, "Làm lại từ đầu" |
| 1.0.87 | Font DejaVu Sans Bold như video mẫu |
| 1.0.90 | Lớp phủ gọn hơn, câu nghe không đè phụ đề có sẵn |
| 1.0.95 | Lớp phủ giống video mẫu: dùng chỗ trống của nhãn, đoạn nhiều dòng, chữ dọc, tách dòng gộp, cạnh sắc; nút Claude nổi hơn |
| 1.0.96 | Mới cập nhật: thêm Thông báo cập nhật của game (v2.1.1 ngày 17/12, mùa S2) |
| 1.0.97 | Đội hình: khung "Đội hình mới mùa S2" |
| 1.0.98 (dự kiến) | Đội hình: 20 bài viết lại theo trang chính thức, có nút chép mã; 20 mã khác theo kỳ thủ; báo bảng số liệu 13/12 đã cũ và link sang DataWXQ. Mới cập nhật: tin ngày 22/12 |

## 9. Việc còn dở

- **Dịch video chưa thử trên video gốc tiếng Trung thật** của chủ dự án. Mới thử trên cảnh dựng giống (`tools/dev/make_scene.py`) và video của máy ảo. Có video gốc thì chạy `ocr_frames.py` + `look_real.py` để so từng khung với video mẫu.
- **DataWXQ**: chờ sự cho phép đã xác minh (mục 2.5).
- **Khóa ký APK `signing/debug.keystore` đang công khai** trong kho. Ai có file này có thể ký một APK cài đè lên app. Nên đổi sang khóa riêng cất trong GitHub Secrets. Đổi khóa thì người dùng phải gỡ app cũ một lần. Chưa làm, cần chủ dự án đồng ý.
- Đề xuất chưa làm: nút tải lại cho khung Đội hình S2 (hiện chờ 3 tiếng).
- iPhone: chưa có bản (cần tài khoản Apple Developer).

## 10. Cho người làm tiếp

- Quyền đẩy code: chủ dự án thêm tài khoản GitHub của người làm tiếp vào **Settings → Collaborators** của kho, hoặc người làm tiếp fork kho rồi gửi pull request. Không dán mật khẩu hay token vào chat.
- Trang web "Trợ lý phiên dịch" nằm trong tài khoản Claude của chủ dự án. Tài khoản khác không sửa được trang đó, và theo thỏa thuận 2.1 thì cũng không cần sửa.

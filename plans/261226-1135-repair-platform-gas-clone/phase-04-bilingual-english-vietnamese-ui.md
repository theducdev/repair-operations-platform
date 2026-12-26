# Phase 04: Ngôn ngữ giao diện và danh mục (Anh, tooltip Việt)

## Mục tiêu
Không còn chữ Hán trên giao diện, thông báo, thư, file xuất và danh mục, trừ 7 tên người phụ trách. Nhãn ngắn ghi tiếng Anh kèm tooltip tiếng Việt, câu dài ghi `English (Tiếng Việt)`. Bố cục giữ sát bản gốc, không vỡ.

## Phụ thuộc
- Phase 2 và 3 (chuỗi thông báo của server), Phase 1 (script so khớp).
- Bảng thuật ngữ đã được duyệt ngày 26/12. Bản dịch nội dung danh mục không cần bạn duyệt.

## Files sẽ tạo/sửa
- `docs/glossary-en-vi.md` (tạo mới): bảng thuật ngữ đã duyệt, dùng thống nhất cho mọi chuỗi.
- `gas/*.html` (sửa): bản gốc có 425 dòng chứa chữ Hán, khoảng 370 chuỗi khác nhau.
- `gas/ScriptTooltips.html` (tạo mới): từ điển nhãn Anh sang Việt và đoạn mã gắn tooltip.
- `gas/Index.html` (sửa): thêm một dòng `include` cho file trên.
- `gas/*.gs` (sửa): thông báo server, tên vai trò, tiêu đề cột sheet, nội dung thư.
- `gas/SeedGuide.gs` (sửa): 3 tên loại bài, 25 tiêu đề, 160 dòng nội dung có chữ Hán (trên 384 dòng).
- `gas/SeedErrorCodes.gs` (sửa): 325 ô 中文描述, 10 ô 說明, 10 ô CMD ghi `無指令`.
- `gas/SeedDefectCodes.gs` (sửa): 101 ô 中文描述, 7 ô 備註.
- `gas/SeedMenu.gs` (sửa): 35 giá trị Location có chữ Hán.
- `gas/LegacyValueMap.gs` (tạo mới): bảng đổi giá trị cũ sang mới cho 2 loại sửa chữa và 35 Location, dùng khi nạp Excel.
- `scripts/check-frontend-matches-original.js` (sửa): thêm 4 phép kiểm.
- `scripts/check-translation-keeps-technical-tokens.js` (tạo mới).

## Quy tắc dịch
1. Chọn dạng chữ theo chỗ hiển thị:

   | Loại chữ | Dạng |
   |---|---|
   | Menu, nút, nhãn form, bộ lọc, chữ gợi ý trong ô nhập, tiêu đề cột, phân trang, thẻ tổng, thanh và thẻ Dashboard, vai trò ở góc phải | Tiếng Anh, tooltip tiếng Việt |
   | Lựa chọn trong ô chọn (2 loại sửa chữa, 3 loại bài) | Tiếng Anh ngắn, ví dụ `Machine Repair`; không tooltip riêng, nhãn của ô đó có |
   | Tiêu đề trang, tiêu đề mục trong form, thông báo, hộp xác nhận, đoạn hướng dẫn | `English (Tiếng Việt)`, vì các chỗ này có đủ chỗ hoặc xuống dòng được |
   | Thư, tiêu đề cột và tên file Excel xuất | `English (Tiếng Việt)` |

   Nhãn bản gốc đã là tiếng Anh (SN, Model Name, Status…) giữ nguyên chữ, chỉ thêm tooltip.
2. Không dịch: Close / on going / Pending / Verifying, tên trạm, Category, Responsibility, mã lỗi, tên流程 và 異常描述 (vốn là tiếng Anh), lệnh, log, từ khoá, định dạng nhãn `【mã】mô tả`, tên sheet, logo.
3. 7 tên người phụ trách viết bằng chữ Hán giữ nguyên: là tên riêng, không đoán cách viết khác.
4. Chuỗi vừa hiển thị vừa là khoá logic phải đổi đồng bộ ở frontend, backend và seed: 3 loại bài hướng dẫn, 2 loại sửa chữa, ký hiệu ảnh `[圖N]` đổi thành `[Img N]`.
5. Câu có biến ghép (ví dụ "第 1 頁 / 共 3 頁", "共找到 N 筆資料") viết lại cả câu, không dịch từng mảnh.
6. Tên sheet trong file Excel xuất tối đa 31 ký tự (giới hạn của Excel): dùng tên tiếng Anh nếu bản song ngữ dài quá.
7. Cột 中文描述 của mã lỗi thành cột tiếng Việt, chỉ ghi tiếng Việt vì cột 異常描述 bên cạnh đã là tiếng Anh. Ô trống giữ trống.
8. Location có chữ Hán: giữ tiền tố mã, ví dụ `LO1-7_Crystal Oscillator(晶振元件)` thành `LO1-7_Crystal Oscillator (Bộ dao động tinh thể)`.
9. Bài hướng dẫn: tiêu đề và từng dòng chữ ở dạng `English (Tiếng Việt)`; dòng là lệnh, log, giá trị thì giữ nguyên; ảnh giữ nguyên vị trí.
10. Đầu trang: bản gốc đã có hai dòng (tên tiếng Trung, bên dưới là tên tiếng Anh trong ngoặc). Bản clone đặt tên tiếng Anh ở dòng trên, tên tiếng Việt trong ngoặc ở dòng dưới, nên phần đầu trang giữ nguyên bố cục.
11. Font của dòng tiêu đề (`標楷體`, font thư pháp chữ Hán) đổi sang font của thân trang, vì font cũ thiếu dấu tiếng Việt. Đây là dòng CSS duy nhất thay đổi.
12. Tooltip gắn bằng một đoạn mã chung, không sửa từng thẻ: khi rê chuột hoặc focus, đoạn mã tra chữ của nhãn trong từ điển và đặt thuộc tính `title`. Nhờ vậy nhãn do JS vẽ sau (bảng, thẻ, mail) cũng có tooltip và các dòng mã gốc không phải đổi. Không đè `title` có sẵn.

## Giao diện giống bản gốc tới đâu
Giao diện không vẽ lại. Bản clone chạy chính HTML, CSS, JS của bản gốc và chỉ thay phần chữ. Số đo trên mã gốc (2.800 dòng):
- 2.375 dòng (84,8%) giữ nguyên từng ký tự.
- 425 dòng còn lại (200 dòng HTML, 224 dòng JS, 1 dòng CSS) chỉ đổi phần chữ; thẻ, id, class, style và logic trên các dòng đó giữ nguyên.
- CSS giữ 177 / 178 dòng: màu, khoảng cách, cỡ chữ, bo góc, bóng đổ, kiểu nút, bảng, thẻ, hộp thoại đều như bản gốc.
- Thêm ngoài bản gốc: file script tooltip, 4 nút menu RMA, escape khi vẽ bảng, sửa 2 ID nút phân trang.

Khác biệt nhìn thấy bằng mắt:
- Ngôn ngữ của mọi chữ.
- Nhãn tiếng Anh hơi dài hơn. Đo độ rộng chữ bằng font của trang gốc trên các nhãn tiêu biểu:

  | Khu vực | Tiếng Anh | Tiếng Việt | Song ngữ |
  |---|---|---|---|
  | Menu, 7 nút Editor | 112% | 124% | 200% |
  | Tiêu đề cột 待結案清單 | 103% | 110% | 208% |
  | Thanh lọc 待結案清單 | 104% | 117% | 233% |
  | Tiêu đề thẻ Dashboard | 115% | 141% | 267% |

- Menu Editor tính cả 3 mục RMA rộng khoảng 1.508 px (bản gốc 980 px): 1 hàng ở 1920 px, 2 hàng ở 1366 px. Superuser có thêm 2 mục nên có thể xuống 2 hàng ở 1920 px. Tính từ độ rộng chữ, chưa đo trên bản clone.
- Font của dòng tiêu đề.
- Editor thấy thêm 3 mục menu RMA.

Không có con số phần trăm "giống về hình ảnh": chữ đã đổi ngôn ngữ nên so từng điểm ảnh không còn ý nghĩa. Thay vào đó, mức giống được nghiệm thu bằng LANG-06 (so từng dòng mã) và LANG-08 (CSS, cây thẻ, ảnh đặt cạnh nhau).

## Bảng thuật ngữ đã duyệt

Ngoài ngoặc là chữ tiếng Anh hiển thị, trong ngoặc là tiếng Việt (nằm trong tooltip hoặc ghi kèm, theo quy tắc 1).

| Bản gốc | Bản clone |
|---|---|
| 維修作業整合平台 | Repair Operations Integration Platform (Nền tảng tích hợp nghiệp vụ sửa chữa) |
| 戰情室 Dashboard | Dashboard (Bảng điều hành) |
| 維修指南 | Repair Guide (Hướng dẫn sửa chữa) |
| 新增維修單 | New Repair Ticket (Tạo phiếu sửa chữa) |
| 待結案清單 | Open Tickets (Phiếu chưa đóng) |
| 搜尋引擎 | Search (Tìm kiếm) |
| Error Code 查詢字典 | Error Code Dictionary (Từ điển mã lỗi) |
| Error Code 維護 | Error Code Maintenance (Quản lý mã lỗi) |
| 通知名單與排程 | Notifications & Schedules (Thông báo và lịch chạy) |
| 歷史修正站 | Edit Ticket (Sửa phiếu) |
| 進階統計與分析 | Advanced Statistics (Thống kê nâng cao) |
| 機台維修 (Machine) | Machine Repair (Sửa máy) |
| 小板維修 (Board) | Board Repair (Sửa bo mạch) |
| CM廠 | CM Site (Nhà máy) |
| 異常排除說明 | Troubleshooting (Xử lý sự cố) |
| 維修知識分享 | Repair Knowledge (Kinh nghiệm sửa chữa) |
| 測試指令說明 | Test Commands (Lệnh kiểm thử) |
| 訪客 / 檢視者 / 編輯者 | Guest (Khách) / Viewer (Chỉ xem) / Editor (Biên tập viên) |
| 通行密碼 | Passcode (Mật khẩu) |
| 警戒線 | Warning Lines (Ngưỡng cảnh báo) |
| 附件 | Attachment (Tệp đính kèm) |
| 匯出 Excel | Export Excel (Xuất Excel) |
| 台 / 片 | units (máy) / pcs (bo) |
| 維修日報 | Daily Repair Report (Báo cáo sửa chữa hằng ngày) |
| Fail Date / Finished Date | Fail Date (Ngày lỗi) / Finished Date (Ngày xong) |
| Operator | Operator (Người phụ trách) |

Chuỗi ngoài bảng dịch theo cùng cách dùng từ, không hỏi lại từng chuỗi.

## Implementation steps
1. Ghi bảng thuật ngữ vào `docs/glossary-en-vi.md`.
2. Dịch từng file trang. Xong mỗi file thì tách các khối `<script>` ra kiểm cú pháp, vì dấu nháy trong câu tiếng Anh dễ làm gãy chuỗi JS.
3. Dịch chuỗi phía server: thông báo trả về, tên vai trò, tiêu đề và thân thư, tiêu đề cột của sheet mới tạo.
4. Đổi các chuỗi khoá ở quy tắc 4 đồng bộ ở frontend, backend, seed. Viết `ScriptTooltips.html` theo quy tắc 12.
5. Dịch danh mục seed theo quy tắc 7, 8, 9.
6. Viết `LegacyValueMap.gs`; cả hai công cụ nạp Excel (phiếu sửa chữa, Master Report) áp bảng này để phiếu từ bản gốc khớp danh mục mới.
7. Viết script kiểm token kỹ thuật: với mỗi ô và mỗi dòng đã dịch, mọi token kỹ thuật của bản gốc (số hex, tên lệnh, đường dẫn, chuỗi trong ngoặc kép, mã linh kiện, con số) phải còn nguyên trong bản dịch.
8. Mở rộng script so khớp frontend:
   - không còn ký tự Hán (U+3400 đến U+9FFF) trong `gas/`, trừ 7 tên người và bảng giá trị cũ trong `LegacyValueMap.gs`;
   - mọi dòng khác bản gốc phải là dòng có chữ Hán ở bản gốc, hoặc thuộc các mục sai khác còn lại trong danh sách ở phase 1;
   - mọi nhãn ngắn trong giao diện đều có mục trong từ điển tooltip;
   - từng khối `<script>` qua `node --check`.
9. Tự soát: đọc lại toàn bộ 30 bài và các ô mô tả sau khi dịch, đối chiếu cách dùng từ với bảng thuật ngữ.
10. Cập nhật `docs/api-contract.md` với các chuỗi khoá mới.

## Todo list
- [ ] Ghi bảng thuật ngữ vào docs
- [ ] Dịch 11 file frontend
- [ ] Dịch chuỗi server và thư
- [ ] Đổi chuỗi khoá đồng bộ
- [ ] Script tooltip và từ điển nhãn
- [ ] Dịch 4 file seed
- [ ] Bảng đổi giá trị cũ + áp vào 2 công cụ nạp
- [ ] Script kiểm token kỹ thuật
- [ ] 4 phép kiểm mới trong script so khớp
- [ ] Tự soát bản dịch

## Definition of Done
- [ ] Script so khớp qua cả 4 phép kiểm ở bước 8.
- [ ] Script token kỹ thuật qua trên toàn bộ ô và dòng đã dịch.
- [ ] Số lượng không đổi sau khi dịch: 173 / 327 / 101 / 30; ô trống ở bản gốc vẫn trống.
- [ ] Mọi thuật ngữ trong `gas/` trùng với `docs/glossary-en-vi.md` (script dò các từ trong bảng).
- [ ] Nạp một dòng mang `小板維修 (Board)` và một Location cũ cho ra đúng chuỗi mới (unit test ở phase 5).

## Risks
- Nhãn tiếng Anh dài hơn chút ít, thanh lọc có thể xuống dòng sớm hơn. Bố cục không còn trùng điểm ảnh với bản gốc; kiểm không vỡ ở 1366 và 1920 px trong phase 6.
- Tooltip chỉ hiện khi rê chuột: trên màn hình cảm ứng người dùng chỉ thấy nhãn tiếng Anh. Nếu sau này dùng nhiều máy tính bảng thì cân nhắc nút chuyển EN / VI (ngoài scope).
- Nội dung kỹ thuật do tôi dịch và không có người duyệt: chỗ sai nghĩa có thể lọt. Giảm thiểu: script token, bước tự soát, bản tiếng Trung gốc giữ ở `tests/fixtures/original-catalog.json` để tra lại, quản trị viên sửa trực tiếp trong sheet.
- Đổi tên Location làm phiếu nạp từ bản gốc lệch danh mục nếu quên áp bảng đổi: có unit test và tiêu chí nghiệm thu IMP-02.

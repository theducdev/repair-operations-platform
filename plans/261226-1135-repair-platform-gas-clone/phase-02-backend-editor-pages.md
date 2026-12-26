# Phase 02: Backend các trang Editor

## Mục tiêu
12 hàm server mà các trang Editor gọi đều tồn tại, đúng chữ ký, trả đúng dạng dữ liệu và áp đúng quy tắc ghi như bản gốc. Phần tính toán tách khỏi phần đọc/ghi Sheet để phase 5 test được bằng Node.

## Phụ thuộc
- Phase 1.

## Files sẽ tạo/sửa
Tên theo quy ước chốt ở phase 1; dưới đây là tên trong nháp.
- `gas/Config.gs` (sửa): tên sheet, thứ tự cột, hằng số.
- `gas/Utils.gs` (sửa): đọc/ghi sheet, ngày tháng, khoá, lưu file Drive.
- `gas/Auth.gs` (sửa): `doGet`, `include`, `getUserRole`, kiểm quyền.
- `gas/RecordLogic.gs` (tạo mới): hàm thuần cho lọc, tìm kiếm, thống kê, dựng chuỗi Dashboard.
- `gas/Repair.gs` (sửa): `getDropdownData`, `saveRepairData`, `updateRepairData`, `searchRecords`, `getPendingRecordsByCM`, `getAdvancedStatistics`.
- `gas/ErrorCodes.gs` (sửa): `getErrorCodes`.
- `gas/Guide.gs` (sửa): `getRepairGuideData`, `getGuideHintMap`, `saveRepairGuide`.
- `gas/Dashboard.gs` (sửa): `getWipDashboardData`, `recordDailyRepairSnapshot`.
- `gas/Setup.gs` (sửa): `setupSystem`, `importRepairExport`.
- `gas/PageRecords.html`, `gas/PageMasterReport.html` (sửa): escape chữ khi vẽ ô bảng.

## Contract đọc đã kiểm chứng trên bản gốc
- **Dòng phiếu**, 26 phần tử: 0 OEM, 1 Project, 2 Build, 3 SKU, 4 SN, 5 Station, 6 Failure date (`yyyy/M/d`), 7 Test code (`【F16-0008】流程-描述`), 8 Failure log, 9 Action, 10 Root cause, 11 Responsibility, 12 Status, 13 Finished date, 14 Operator, 15 Category, 16 Location, 17 Remark, 18 Defect code, 19 Repair day, 20 thời điểm sửa cuối (`yyyy/MM/dd HH:mm:ss`), 21 email người sửa, 22 link đính kèm nối bằng `,\n`, 23 loại sửa chữa, 24 số dòng trong sheet (dòng dữ liệu đầu là 2), 25 `Repair Data`.
- **`getPendingRecordsByCM("")`**: phần tử 0 là dòng tiêu đề 24 cột, sau đó là mọi phiếu chưa Close theo thứ tự sheet. `close` viết thường cũng tính là đã đóng.
- **`searchRecords(q, type, start, end, cm, project, status, repairType)`**: không có dòng tiêu đề, theo thứ tự sheet. Khoảng ngày lọc theo Failure date, tính cả hai đầu. Status so khớp chính xác, phân biệt hoa thường. SN / Model / Failure log tìm chuỗi con, không phân biệt hoa thường. Chỉ `failCode` và `defectCode` tách dấu phẩy thành điều kiện OR.
- **`getAdvancedStatistics({oem, projectName, startDate, endDate})`**: lọc theo Failure date, gồm mọi trạng thái. Ô trống thành `Unknown`. `repairEfficiency` chia theo cột Repair day đã lưu: `<3 days`, `3~5 days` (3 đến 5), `over 5 days`.
- **`getWipDashboardData()`**: `{today, days[], warnLines:[10,20,30], highWip:30, historyRows, historyLastDate, factories:[{name, machineTotal, boardTotal, machine:{on,pe,ve,out}, board:{...}}]}`. `days` từ cùng ngày hai tháng trước đến hôm nay. Ngày không có bản chụp thì `on/pe/ve` là `null`. `out` đếm phiếu Close theo Finished date. Hôm nay tính trực tiếp từ phiếu. Phiếu không ghi loại tính là 機台.
- **`getErrorCodes()`**: `test` 10 cột `[code, chữ cái, mã流程, tên流程, mô tả, 說明, CMD nối "\n", nhãn, 中文, từ khoá nối "\n"]`; `defect` 5 cột `[code, mô tả, 中文, 備註, nhãn]`.
- **`getRepairGuideData()`**: phần tử 0 là tiêu đề; mỗi bài `[類別, 標題, nội dung HTML, 備註, mã lỗi "A, B", người tạo, thời điểm, ""]`. Văn bản đã escape HTML, xuống dòng là `<br>`, ảnh là thẻ `<a><img>`.
- **`getGuideHintMap()`**: `{mã test: [tiêu đề bài]}`, chỉ lấy bài 異常排除說明.
- **`getUserRole(email, pin)`**: không email → 訪客; sai mật khẩu → 檢視者 kèm email; đúng → 編輯者, `isEditor: true`.

## Quy tắc ghi rút ra từ 10.781 phiếu gốc
Chi tiết và số liệu ở [báo cáo rà nghiệp vụ](reports/business-fidelity-review.md).
- Tạo phiếu: Test code và Defect code phải thuộc danh mục. **Sửa phiếu thì không kiểm**, vì phiếu cũ mang mã dạng cũ.
- Phiếu lưu nguyên chuỗi nhãn mã lỗi tại lúc lưu; đổi mô tả mã về sau không đổi phiếu cũ.
- Mỗi phiếu một Test code. Nhiều SN cách nhau dấu phẩy thì tách mỗi SN một phiếu.
- Không chặn trùng SN, kể cả khi SN đó đang có phiếu mở.
- Repair day lưu lúc ghi: phiếu mở lấy hôm nay trừ ngày lỗi, phiếu Close lấy ngày xong trừ ngày lỗi, âm thì 0.
- Không chặn ngày xong trước ngày lỗi; không tự xoá ngày xong khi mở lại phiếu.
- Phiếu 小板 không lưu Model, Build, Location, Responsibility.
- Chữ người dùng nhập lưu nguyên văn, giữ xuống dòng và ký tự `<`.
- Editor sửa được phiếu của mọi nhà máy.

## Điểm suy luận (không quan sát được vì không ghi lên bản gốc)
- Chuỗi thông báo thành công của `saveRepairData` / `updateRepairData`.
- Server kiểm lại trường bắt buộc đúng như frontend (không chặt hơn).
- File đính kèm mới được nối thêm vào danh sách link cũ khi sửa phiếu (nhãn "疊加上傳新附件").
- Danh sách tìm kiếm và 待結案 chỉ lấy sheet `Repair Data`. Frontend có nhãn `[Master]` cho trường hợp trộn, nhưng bản gốc không có dòng nào như vậy để kiểm.

## Implementation steps
1. Tách phần tính toán trong nháp thành hàm thuần ở `RecordLogic.gs`: nhận mảng dòng và điều kiện, trả kết quả, không gọi API Google.
2. Sheet: `Repair Data`, `Menu`, `ErrorCode_Test`, `ErrorCode_Defect`, `Repair Guide`, `WIP_History`, `Permission`. Mọi ô ghi dạng văn bản để giữ số 0 đầu của SN và không biến log bắt đầu bằng `=` thành công thức.
3. Nhà máy hiện trên Dashboard là các nhóm mail có bật 維修日報與圖表 (đúng mô tả trên giao diện gốc). `setupSystem` tạo sẵn DCN và CBT, danh sách người nhận để trống.
4. Ghi phiếu theo đúng mục "Quy tắc ghi": kiểm quyền Editor ở server, kiểm trường bắt buộc, kiểm danh mục mã lỗi chỉ khi tạo mới, dùng `LockService`. Bỏ bước gỡ thẻ HTML của bản nháp.
5. Sửa phiếu: kiểm số dòng hợp lệ và tên sheet hợp lệ.
6. Frontend: bọc giá trị ô trong bảng 待結案, 搜尋, MR và thẻ tổng bằng hàm `escHtml` có sẵn, để chữ như `<C806短路>` hiện đúng và không bị hiểu thành thẻ.
7. File đính kèm: lưu vào một thư mục Drive, chia sẻ "ai có link đều xem được" như bản gốc; tổng dung lượng tối đa 20MB mỗi lần gửi.
8. 維修指南: lưu văn bản thuần + danh sách mã + danh sách link ảnh; dựng HTML khi đọc. Ảnh tải lên Drive, chia sẻ dạng xem bằng link. `setupSystem` tải 7 ảnh của các bài seed từ link công khai của bản gốc, lưu vào Drive của bạn và ghi link mới vào sheet; ảnh nào tải lỗi thì giữ link cũ và ghi ra log.
9. Chụp WIP: ghi mỗi nhà máy 2 dòng (機台, 小板); chạy lại trong ngày thì thay bản chụp của ngày đó.
10. Chặn gọi ẩn danh vào hàm quản trị (`setupSystem`, `importRepairExport`, `recordDailyRepairSnapshot`). Trước khi chọn cách, đọc tài liệu Apps Script về hàm private (hậu tố `_`) với `google.script.run`, trigger, và `Session.getActiveUser` trong web app chạy bằng quyền chủ sở hữu.
11. `importRepairExport`: đọc file Excel xuất từ trang 搜尋引擎 của bản gốc (23 cột) đã dán vào sheet `Import`, nạp vào `Repair Data`, giữ nguyên mã lỗi dạng cũ.
12. Kiểm cú pháp toàn bộ `.gs` bằng `node --check`.

## Todo list
- [ ] Tách hàm thuần sang `RecordLogic.gs`
- [ ] Schema sheet + `setupSystem`
- [ ] Auth và kiểm quyền server
- [ ] 6 hàm phiếu sửa chữa theo quy tắc ghi
- [ ] Escape khi vẽ bảng
- [ ] File đính kèm công khai theo link
- [ ] Error code (đọc) và 維修指南 (đọc, ghi, ảnh)
- [ ] Dashboard + chụp WIP
- [ ] Chặn hàm quản trị
- [ ] Công cụ nạp Excel
- [ ] `node --check` sạch

## Definition of Done
- [ ] 12 hàm có mặt, đúng tên và số tham số: `getUserRole`, `getDropdownData`, `getErrorCodes`, `getGuideHintMap`, `getRepairGuideData`, `saveRepairGuide`, `saveRepairData`, `updateRepairData`, `getPendingRecordsByCM`, `searchRecords`, `getAdvancedStatistics`, `getWipDashboardData`.
- [ ] Mỗi dòng trong mục "Quy tắc ghi" có ít nhất một unit test ở phase 5.
- [ ] Không hàm ghi nào chạy được khi thiếu email/mật khẩu Editor hợp lệ.
- [ ] `node --check` qua trên mọi file `.gs`.
- [ ] Không file code nào tự viết dài quá 200 dòng (file seed và file trang gốc được miễn).

## Risks
- Mỗi request đọc cả sheet: bản gốc cũng trả 10.781 dòng trong một lần gọi nên chấp nhận được ở cỡ dữ liệu hiện tại; ghi chú giới hạn 6 phút/lần chạy vào tài liệu.
- Không giới hạn số lần thử mật khẩu: giữ theo contract gốc, khuyến nghị mật khẩu dài; không thêm cơ chế mới khi chưa được yêu cầu.
- File đính kèm công khai theo link: đúng như bản gốc nhưng là điểm lộ dữ liệu; ghi rõ trong tài liệu quản trị.

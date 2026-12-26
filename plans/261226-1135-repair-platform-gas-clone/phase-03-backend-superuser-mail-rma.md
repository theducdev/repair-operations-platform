# Phase 03: Backend Superuser, mail, RMA

## Mục tiêu
12 hàm server còn lại mà frontend gọi, cộng 2 hàm chạy theo lịch gửi mail, và 4 nút menu để dùng được các trang RMA. Sau phase này cả 24 hàm client gọi đều có mặt.

## Phụ thuộc
- Phase 1; lớp đọc/ghi sheet và kiểm quyền của Phase 2.

## Files sẽ tạo/sửa
- `gas/Auth.gs` (sửa): vai trò Superuser.
- `gas/ErrorCodes.gs` (sửa): `saveDefectCode`, `saveTestCode`.
- `gas/Mail.gs` (sửa, tách đôi nếu vượt 200 dòng): `getMailSettings`, `saveMailSettings`, `setScheduleEnabled`, `sendDailyReportTest`, `sendCodeDigestTest`, `sendDailyReportEmails`, `sendErrorCodeDigest`.
- `gas/MasterReport.gs` (sửa): `getMRDropdownData`, `getMRPendingRecords`, `searchMRRecords`, `updateRmaData`, `importMappedExcelData`.
- `gas/Repair.gs` (sửa): nhánh `rma` của `saveRepairData`.
- `gas/Index.html` (sửa): 4 nút menu RMA.

## Contract nhìn thấy từ frontend gốc
- **`saveDefectCode({desc, cn, remark, userEmail, userPin})`** → `{ok, message, duplicate?}`.
- **`saveTestCode({letter, flowMode, flowNo, flowName, desc, cn, note, cmds[], keywords[], force, ...})`** → `{ok, message, code, duplicate?, needConfirm?}`. `needConfirm` làm client hỏi lại rồi gọi lần hai với `force: true`.
- **Mã Defect**: `EC` + 3 chữ số, lấy số lớn nhất + 1. **Mã Test**: chữ cái `N P R C U D B F` + 2 chữ số流程 + `-` + 4 chữ số; nhãn `【mã】tên流程-mô tả`.
- **Trùng lặp**: trùng mô tả Defect thì chặn; trùng mô tả Test trong cùng流程 thì chặn, khác流程 thì cảnh báo; trùng tên流程 trong cùng chữ cái thì chặn. So sánh bỏ hoa thường và khoảng trắng thừa.
- **CMD và từ khoá** lưu trong ô dạng `[chuỗi1][chuỗi2]`; chuỗi chứa `][` bị từ chối. Tên sheet `ErrorCode_Test` (ghi trên giao diện gốc).
- **`getMailSettings(auth)` / `saveMailSettings({groups, ...})`** → `{ok, message, groups:[{name, to[], cc[], daily, code}], knownFactories[], status}`.
- **`status`**: `snapshot {enabled, hour, historyRows, lastDate, lastRun}`, `daily {enabled, hour, highWip, lastRun}`, `code {enabled, hour, since, pendingDefect, pendingTest, lastRun}`.
- **`setScheduleEnabled({kind: snapshot|daily|code, enabled, ...})`**, **`sendDailyReportTest({factory, ...})`**, **`sendCodeDigestTest(auth)`** → `{ok, message, status?}`.
- **維修日報**: mỗi nhà máy một thư, tiêu đề `【代工廠】維修日報`; 機台 待維修 lớn hơn `highWip` thì thêm cảnh báo High WIP vào tiêu đề và thân thư; thân thư có 2 biểu đồ WIP (機台, 小板); chỉ gửi nhóm bật 日報 và có To.
- **新增 Code 通知**: chỉ gửi khi trong ngày có mã mới; đính kèm Excel toàn bộ mã; người nhận là hợp của mọi nhóm bật 通知, mỗi người một thư.
- **Dòng Master Report**, 69 phần tử: 0-22 giống phiếu sửa chữa; 23 Part Number, 24 kid, 25 Subject, 26 Priority, 27 Assignee, 28 Firmware, 29 TAC Status, 30-38 nhóm CRM (32 Request date, 33 RMA No., 34 Ufi RMA Case), 39-60 nhóm 維修中心 (50 Debug Action, 51 Root Cause), 61 TAC Issue No, 62 Replaced/Repaired Board, 63-67 vật tư, 68 số dòng. Thứ tự đầy đủ lấy từ hàm `loadToEditRma` của frontend.
- **`getMRPendingRecords({loc, sn})`**: phần tử 0 là tiêu đề. **`searchMRRecords({loc, reqStart, reqEnd, tacStatus, sn, ufiCase, model, partNo})`**: không tiêu đề. **`updateRmaData(form, rowIdx)`** và **`importMappedExcelData(rows, email, pin)`** trả chuỗi; nạp thành công thì chuỗi có `✅`.
- **`getMRDropdownData()`** → `{models[], locs[], statuses[]}` (bản gốc đang trả 3 mảng rỗng).

## Điểm suy luận (không quan sát được: không có quyền Superuser, Master Report gốc rỗng)
- Tên hiển thị của vai trò Superuser.
- Giờ chạy: 維修日報 08:00, 新增 Code 通知 22:00 (đã chốt theo đề xuất). Bố cục chi tiết thân thư.
- Điều kiện "chưa kết thúc" của MR 待結案清單: TAC Status khác `Finish` và Status chưa Close.
- Nạp Excel Master Report: không có file mẫu, nên ánh xạ theo tên cột trùng nhãn trên form; dòng trùng S/N + RMA No. + Ufi RMA Case thì cập nhật ô có giá trị, còn lại thêm mới (frontend ghi "上傳並比對資料").
- Mã seed không tính là "mã mới", nên lần chạy đầu không gửi thư 通知.

## Implementation steps
1. Sheet `Permission` nhận 2 vai trò `Superuser` và `Editor`. Mọi hàm ở phase này kiểm quyền tại server: nhóm 維護 và 通知 cần Superuser, nhóm RMA cần Editor.
2. Rà `saveDefectCode` / `saveTestCode` trong nháp theo contract trên; đánh số và kiểm trùng trong `LockService` để hai người tạo cùng lúc không trùng mã.
3. Danh sách mail lưu trong Script Properties; kiểm định dạng email và tên nhóm trùng khi lưu.
4. `setScheduleEnabled`: xoá trigger cũ cùng hàm rồi tạo lại, không để trùng trigger.
5. Thư 日報: dựng biểu đồ bằng dịch vụ Charts của Apps Script, nhúng vào thư. Trước khi viết, đọc tài liệu `Charts` và `MailApp` (ảnh nhúng, hạn mức gửi mỗi ngày).
6. Thư 通知: xuất 2 sheet mã ra Excel rồi đính kèm; ghi mốc "đã thông báo đến" sau khi gửi thành công.
7. Hai hàm chạy theo lịch (`sendDailyReportEmails`, `sendErrorCodeDigest`) dùng cùng cơ chế chặn gọi ẩn danh đã chọn ở phase 2.
8. RMA: rà `MasterReport.gs` trong nháp theo thứ tự 69 cột; `saveRepairData(form, 'rma')` ghi vào sheet `Master Report`; chữ lưu nguyên văn như phase 2.
9. Thêm `nav-rma`, `nav-mrpending`, `nav-mrsearch` (hiện với Editor, ẩn với 訪客 giống 新增維修單) và `nav-edit-rma` (ẩn, giống `nav-edit`). Thêm mục này vào danh sách cho phép của script so khớp.
10. `node --check` toàn bộ; cập nhật `docs/api-contract.md`.

## Todo list
- [ ] Vai trò Superuser + kiểm quyền
- [ ] `saveDefectCode`, `saveTestCode`
- [ ] Danh sách mail + 3 lịch chạy
- [ ] Thư 日報 (2 biểu đồ) và thư 通知 (Excel)
- [ ] 5 hàm Master Report + nhánh `rma`
- [ ] 4 nút menu RMA
- [ ] Cập nhật api-contract

## Definition of Done
- [ ] Script đối chiếu: mọi tên hàm frontend gọi qua `google.script.run` (kể cả 3 tên truyền dạng chuỗi trong `mailCall`) đều có hàm server cùng tên; đủ 24.
- [ ] Hàm nhóm 維護 và 通知 từ chối tài khoản Editor; hàm nhóm RMA từ chối 訪客.
- [ ] Hai hàm gửi mail theo lịch không gọi được từ client ẩn danh (kiểm trên bản deploy ở phase 6).
- [ ] `node --check` qua; không file tự viết nào quá 200 dòng.

## Risks
- Hai phần này không có dữ liệu gốc để so: bảng nghiệm thu ở phase 6 là căn cứ chính; bạn nên xem kỹ nhất phần này.
- Hạn mức MailApp của tài khoản Google thường thấp (khoảng 100 người nhận mỗi ngày): xác minh con số trong tài liệu chính thức và ghi vào tài liệu quản trị.
- Nạp Excel Master Report với tên cột lạ: cột không nhận ra thì bỏ qua và báo số dòng đã bỏ.

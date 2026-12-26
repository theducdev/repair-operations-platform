# Phase 05: Unit test và đối chiếu bản gốc

## Mục tiêu
Chứng minh phần tính toán của bản clone cho cùng kết quả với bản gốc trên cùng dữ liệu, các quy tắc ghi đúng như đã rút ra từ dữ liệu gốc, và phần Superuser / RMA đúng contract, trước khi deploy.

## Phụ thuộc
- Phase 2, 3 và 4.

## Files sẽ tạo/sửa
- `tests/load-gas-source.js` (tạo mới): nạp các file `.gs` thuần vào Node bằng `vm`.
- `tests/record-logic.test.js` (tạo mới): lọc, tìm kiếm, thống kê, Repair day, chuỗi Dashboard.
- `tests/repair-write-rules.test.js` (tạo mới): quy tắc ghi phiếu ở phase 2.
- `tests/catalog-output.test.js` (tạo mới): `getErrorCodes`, `getRepairGuideData`, `getGuideHintMap` dựng từ seed so với dữ liệu bản gốc trả về.
- `tests/error-code-rules.test.js` (tạo mới): đánh số, kiểm trùng, định dạng `[a][b]`.
- `tests/master-report-rules.test.js` (tạo mới): lọc MR, ánh xạ và so khớp khi nạp Excel.
- `tests/mail-settings-rules.test.js` (tạo mới): kiểm danh sách mail, gộp người nhận.
- `tests/fixtures/original-catalog.json` (tạo mới): phản hồi danh mục của bản gốc đã lấy lúc khảo sát.
- `scripts/parity-check-in-page.js` (tạo mới): chạy trong trang bản gốc, so kết quả hàm clone với API gốc.

## Implementation steps
1. Unit test bằng `node:test`, không thêm thư viện. Ca kiểm đọc dữ liệu:
   - khoảng ngày tính cả hai đầu, ngày dạng `2026/4/3`;
   - Status phân biệt hoa thường khi lọc, nhưng `close` viết thường vẫn tính là đã đóng;
   - mã lỗi tách dấu phẩy, SN thì không;
   - ô trống thành `Unknown`;
   - Repair day 2 / 3 / 5 / 6 rơi vào 3 nhóm với số lượng 1 / 2 / 1;
   - Dashboard: ngày không có bản chụp là `null`, hôm nay tính trực tiếp, `out` đếm theo Finished date, phiếu không ghi loại tính là 機台, khoảng "hai tháng" qua cuối tháng (30/04 lùi về 28/02).
2. Ca kiểm quy tắc ghi, mỗi dòng trong mục "Quy tắc ghi" của phase 2 một ca:
   - tạo phiếu với mã ngoài danh mục bị từ chối; sửa phiếu mang `EC066_Bent Pin` thì lưu được;
   - 2 SN cách nhau dấu phẩy ra 2 phiếu; SN trùng phiếu đang mở vẫn tạo được;
   - ngày xong trước ngày lỗi lưu được, Repair day bằng 0;
   - mở lại phiếu đã Close không làm mất ngày xong;
   - phiếu 小板 không lưu Model, Build, Location, Responsibility;
   - Root cause `<C806短路>` có xuống dòng: lưu và đọc lại y nguyên.
3. Ca kiểm cho phase 3:
   - Defect: `EC101` + 1 = `EC102`; trùng mô tả khác hoa thường vẫn bị chặn;
   - Test: thêm vào流程 có sẵn lấy số thứ tự kế tiếp; 流程 mới bắt đầu `-0001`; trùng trong cùng流程 chặn, khác流程 trả `needConfirm`, có `force` thì tạo;
   - `[a][b]` đọc ra thành 2 dòng và ghi lại đúng như cũ; chuỗi chứa `][` bị từ chối;
   - danh sách mail: email sai định dạng và tên nhóm trùng bị từ chối; người nhận trùng giữa các nhóm chỉ còn một;
   - MR: lọc theo Location, TAC Status, khoảng Request date, 4 ô tìm chuỗi con; nạp Excel cập nhật dòng trùng khoá và thêm dòng mới.
4. Kiểm quyền: hàm ghi từ chối khi thiếu hoặc sai mật khẩu; hàm Superuser từ chối Editor.
5. Test danh mục: nạp seed vào hàm dựng dữ liệu, so với `original-catalog.json` (327 dòng test, 101 dòng defect, 31 dòng guide, 9 khoá hint). Cột không dịch (mã, tên流程, 異常描述, nhãn, CMD, từ khoá, mã gắn với bài, người tạo, thời điểm) phải bằng tuyệt đối. Cột đã dịch ở phase 4 kiểm cùng số dòng, ô trống vẫn trống, và qua script token kỹ thuật.
   - nạp Excel: dòng mang loại sửa chữa và Location dạng cũ được đổi sang chuỗi mới; giá trị không có trong bảng đổi thì giữ nguyên.
6. Đối chiếu trong trang: mở bản gốc, nạp mã `RecordLogic` vào trang, lấy toàn bộ phiếu bằng `searchRecords` rỗng, đổi 2 chuỗi loại sửa chữa sang chuỗi mới (đúng như công cụ nạp sẽ làm), rồi so với API gốc. Dữ liệu phiếu chỉ nằm trong bộ nhớ trang; script chỉ trả về số đếm khớp/lệch, không lưu phiếu ra đĩa. Các phép so:
   - `searchRecords`: mỗi kiểu tìm 3 từ khoá, 3 khoảng ngày, lọc CM / Model / Status / 維修類型;
   - `getPendingRecordsByCM("")`: cùng tập dòng, cùng thứ tự;
   - `getAdvancedStatistics`: không lọc, lọc DCN, lọc CBT, 3 khoảng ngày; so cả 5 nhóm;
   - `getWipDashboardData`: chuỗi `out` và số hôm nay của từng nhà máy, 機台 và 小板.
7. Sửa mọi chỗ lệch rồi chạy lại. Chỗ nào không thể khớp thì ghi vào `docs/api-contract.md` kèm lý do.
8. Giao agent `tester` chạy lại toàn bộ test, agent `code-reviewer` rà code backend.

## Todo list
- [ ] Bộ nạp `.gs` cho Node
- [ ] Unit test đọc dữ liệu
- [ ] Unit test quy tắc ghi
- [ ] Unit test mã lỗi, mail, Master Report
- [ ] Test kiểm quyền
- [ ] Test danh mục so với bản gốc
- [ ] Script đối chiếu trong trang
- [ ] Sửa lệch, chạy lại
- [ ] Tester + code review

## Definition of Done
- [ ] `node --test tests/` qua toàn bộ.
- [ ] Mỗi dòng "Quy tắc ghi" của phase 2 có ca kiểm tương ứng và qua.
- [ ] Đối chiếu trong trang: mọi phép so ở bước 6 khớp, hoặc chỗ lệch đã được ghi lại kèm lý do và bạn đã xem.
- [ ] Không phiếu thật nào được ghi vào repo hay thư mục dự án.
- [ ] Các điểm code-reviewer nêu đã xử lý hoặc có lý do giữ.

## Risks
- Bản gốc đang được dùng, dữ liệu đổi giữa hai lần gọi: mỗi phép so lấy dữ liệu và gọi API gốc sát nhau; lệch 1-2 dòng thì chạy lại trước khi kết luận.
- Unit test của phase 3 chỉ chứng minh code đúng với contract suy ra từ frontend, không chứng minh giống backend gốc.

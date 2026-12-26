# Nghiệm thu F1: phân quyền, phiếu, danh sách mở, tìm kiếm

Bản kiểm: URL đã deploy, ngày 26/12/2026, 13:01-13:15 (giờ HCM). Điều khiển giao diện thật bằng script trong trang (điền ô, gọi click của nút, đọc sheet sau khi lưu). `alert`/`XLSX.writeFile` được chặn để đọc nội dung; file Excel được ghi ra bộ nhớ rồi đọc lại. Không mở file bằng phần mềm Excel.

| Mã | Kết quả | Bằng chứng |
|---|---|---|
| AUTH-01 | Đạt | Hộp đăng nhập hiện khi mở. Khách thấy đúng 6 mục: dashboard, guide, pending, search, errorcode, advanced; 0 nút sửa ở hai bảng; ẩn nút thêm bài |
| AUTH-02 | Đạt | "Please enter your email. (Vui lòng nhập email.)" |
| AUTH-03 | Đạt | Sai mật khẩu và email lạ cho cùng thông báo "Sign-in failed…"; hộp vẫn mở; vẫn [Guest], 6 mục |
| AUTH-04 | Đạt | "ed@test.local [Editor]", hộp tự đóng; thêm nav-main, nav-rma, nav-mrpending, nav-mrsearch; có nút sửa; không có errormgr, notify |
| AUTH-05 | Đạt | Superuser có thêm nav-errormgr, nav-notify |
| AUTH-06 | Đạt | Đang ở page-errormgr, đăng nhập Editor: về page-dashboard, hai mục biến mất |
| AUTH-07 | Đạt | 13 lời gọi (12 hàm) không có mật khẩu và mật khẩu sai: tất cả "Access denied"; "F1-HACK" không xuất hiện ở 5 sheet dữ liệu |
| AUTH-08 | Đạt | Xoá tài khoản tạm khi đang mở form: lưu báo "Access denied", ghi chú trong sheet vẫn trống |
| AUTH-09 | Đạt | Editor gọi 7 hàm mã lỗi/mail: "Superuser only"; khách gọi hàm RMA ghi: "Access denied". Hai hàm đọc RMA công khai theo contract gốc, không thử ở đây |
| AUTH-10 | Đạt | Sau tải lại: hộp đăng nhập hiện, [Guest], ô email và mật khẩu trống; localStorage và cookie rỗng |
| NEW-01 | Đạt | Lần lượt bỏ trống 11 trường: mỗi lần 1 cảnh báo, con trỏ ở đúng ô thiếu; 0 dòng mới |
| NEW-02 | Đạt | 1 dòng 24 cột; "Saved 1 record(s)"; sau 3 giây SN và log trống, ngày 2026-12-26, loại machine |
| NEW-03 | Đạt | "F1-B1, F1-B2" ra 2 dòng giống nhau trừ SN |
| NEW-04 | Đạt | 4 ô ẩn; dòng F1-C1 có 4 cột đó trống, loại Board Repair |
| NEW-05 | Đạt | Client xoá ô và báo cho cả hai mã; server: "Test Failure Code is not in the list", "Defect code is not in the list" |
| NEW-06 | Đạt | Finished date = 2026-12-26, readonly; bỏ trống operator, category, defectCode, rootCause, location, responsibility đều bị chặn đúng ô. Finished date không thử bỏ trống vì tự điền và khoá |
| NEW-07 | Đạt | Mở, lỗi 20/12: form 6, sheet 6. Close, lỗi 21/12: 5 và 5. Ngày lỗi 30/12: 0 và 0 |
| NEW-08 | Đạt | F16-0007 hiện gợi ý; bấm mở page-guide, còn đúng 1 bài "The Line Speed command" |
| NEW-09 | Đạt | 2 link, ANYONE_WITH_LINK / VIEW, tải ẩn danh được "hello one", "hello two"; file 21MB bị chặn, không có dòng mới |
| NEW-10 | Đạt | Bấm 3 lần liền: nút disabled "Processing...", chỉ 1 dòng |
| NEW-11 | Đạt | F1-A1 thứ hai tạo được khi phiếu đầu đang mở |
| NEW-12 | Đạt | 2026/12/26 13:04:15, đồng hồ máy 13:04:22 GMT+7 (đọc sau khi form tự xoá); người sửa ed@test.local |
| EDIT-01 | Đạt | F1-E1 mở bằng nút thật từ danh sách mở, F1-OLD và F1-CBT mở bằng hàm của trang từ kết quả tìm kiếm, F1-000123 bằng nút thật: ô trùng dữ liệu; F1-BRD chọn board; "(File 1) (File 2)" |
| EDIT-02 | Đạt | So toàn sheet: F1-P10 chỉ đổi cột 20 (thời điểm) và 21 (người sửa); Repair Day vẫn 16 vì đúng bằng số ngày hôm nay |
| EDIT-03 | Đạt | Từ tìm kiếm trang 2 lưu xong về page-search trang 2; từ danh sách mở về page-pending; nút Back không lưu ("act" giữ nguyên) |
| EDIT-04 | Đạt | F1: 29 phiếu, on going 28 còn 27, pending 1 lên 2; Dashboard DCN 34 giữ nguyên, 32/2 thành 31/3 |
| EDIT-05 | Đạt | Rời danh sách mở; tìm thấy Close 2026/12/26; Dashboard WIP 34 còn 33, hoàn thành 1 lên 2 |
| EDIT-06 | Đạt | Mở lại: có trong danh sách mở, ngày xong vẫn 2026/12/26, hoàn thành 2 về 1, WIP 34 |
| EDIT-07 | Đạt | EC066_Bent Pin: lưu được, mã giữ nguyên |
| EDIT-08 | Đạt | 3 link, chuỗi link cũ đứng trước |
| EDIT-09 | Đạt | 91 dòng trước và sau, chỉ 2 ô của dòng 76 khác |
| EDIT-10 | Đạt | Sửa phiếu CBT bằng ed@test.local được |
| EDIT-11 | Đạt | 0, 1, 999999, "abc", 2.5, -3: "Record not found", không ghi |
| WIP-01 | Đạt | 77 SN trùng tập và thứ tự với sheet; F1-LOWCLOSE (close thường) bị loại. So với bản gốc: phép đối chiếu riêng 77/77 |
| WIP-02 | Đạt | CBT 39 + DCN 38 = 77 = số dòng bảng; chia theo loại rồi trạng thái |
| WIP-03 | Đạt | Loại 7, nhà máy 39, model 1, trạng thái 12, operator 4, ngày 7, kết hợp 2: bảng, thẻ và số tính tay bằng nhau |
| WIP-04 | Đạt | SN 9, model 1, log 1, Fail code 38, "B01-0001, ZZZ" 38, defect "ec066" 3: khớp số tính tay |
| WIP-05 | Đạt | 15 dòng; trang 1/6 khoá Previous, trang 6/6 khoá Next; không có lỗi JS |
| WIP-06 | Đạt | Lỗi 5/12, hiện 21 |
| WIP-07 | Đạt | "No open tickets…", phân trang ẩn |
| WIP-08 | Đạt | 30 dòng khi lọc F1- (trang chỉ hiện 15), 15 cột |
| SRCH-01 | Đạt | 2026-11-26 đến 2026-12-26 |
| SRCH-02 | Đạt (kiểm riêng) | Đối chiếu trong trang gốc 77/77, tìm kiếm 32/32. Trên bản deploy: 5 kiểu tìm và khoảng ngày 5-8/12 trả đúng 4 phiếu |
| SRCH-03 | Đạt | "Records found (Số phiếu tìm thấy): 33"; không có: "No matching records" |
| SRCH-04 | Đạt | 22 cột đúng thứ tự gốc, cột cuối là người sửa |
| SRCH-05 | Đạt | 99, 0 và trống: 3 cảnh báo, vẫn ở trang 2 |
| SRCH-06 | Đạt | 23 cột, 33/33 dòng, tiêu đề, tên file và sheet song ngữ; SKU "007" và SN "000123" là chuỗi; log 2 dòng nguyên vẹn |
| DATA-01 | Đạt | SN "000123" ở sheet, bảng, Excel (kiểu string). Form sửa kiểm bằng SKU "007" |
| DATA-04 | Đạt | `<C806短路> & "q" 's'`, `<b>`, `<i>`, tiếng Việt, xuống dòng: bảng hiện dạng chữ (0 thẻ bị tạo), form, sau khi lưu lại và Excel đều y nguyên |
| DATA-05 | Đạt | 2026/12/26, 2026/12/5; 2026/12/26 13:12:55 giờ HCM |
| DATA-07 | Đạt một phần | Thêm Model F1-MODEL và Operator F1-Oper trong sheet: hiện ở bộ lọc và form sau tải lại (đã xoá dòng này). Thêm mã lỗi trong sheet: chưa kiểm (không được đổi mã ở lượt này) |

## Lỗi tìm thấy
Không có.

## Cần dọn
- `Repair Data`: 33 phiếu SN bắt đầu bằng `F1-`.
- Drive, thư mục Attachments: `one.txt`, `two.txt`, `three.txt`.

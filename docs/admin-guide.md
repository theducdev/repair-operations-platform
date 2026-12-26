# Quản trị hằng ngày

Mọi dữ liệu nằm trong spreadsheet `Repair Operations Integration Platform - Database`. Sửa trong sheet xong, người dùng tải lại trang là thấy, không cần sửa mã.

**Không đổi tên sheet, thứ tự cột hoặc dòng tiêu đề.** Không sắp xếp, chèn hay xoá dòng trong `Repair Data` và `Master Report` khi có người đang sửa phiếu: trang ghi phiếu theo số dòng.

## Tài khoản

Sheet `Permission`, mỗi dòng một tài khoản: Email, Role, Passcode.

| Việc | Cách làm |
|---|---|
| Thêm người | Thêm dòng, Role ghi `Editor` hoặc `Superuser` |
| Đổi mật khẩu | Sửa ô Passcode |
| Khoá người | Xoá dòng. Lần lưu tiếp theo của người đó bị từ chối, kể cả khi đang mở trang |

- Mật khẩu lưu dạng chữ thường và không giới hạn số lần thử. Dùng mật khẩu dài, từ 12 ký tự. Chỉ chia sẻ spreadsheet cho quản trị viên.
- Guest: chỉ xem. Editor: tạo và sửa phiếu của mọi nhà máy, thêm bài hướng dẫn, dùng RMA. Superuser: thêm quản lý mã lỗi, danh sách mail và lịch chạy.

## Danh mục

**Sheet `Menu`** chứa các ô chọn. Mỗi cột là một danh sách riêng, các dòng không liên quan nhau trừ ba cặp cột:

| Cột | Ý nghĩa |
|---|---|
| A | Nhà máy |
| B + C | Nhà máy + Model |
| D, E, G, H | Build, trạm, trách nhiệm, trạng thái |
| I + J | Nhà máy + người phụ trách |
| K | Category |
| L + M | Category + Location |

Thêm Model: điền nhà máy vào ô trống đầu tiên của cột B và tên model vào cột C cùng dòng. Không đổi bốn trạng thái Close, on going, Pending, Verifying.

**Mã lỗi**: tạo ở trang Error Code Maintenance. Sửa mô tả thì sửa trong `ErrorCode_Test` hoặc `ErrorCode_Defect`; phiếu cũ giữ nguyên chữ cũ. Cột CMD và từ khoá ghi dạng `[a][b]`.

**Bài hướng dẫn**: thêm trên trang, sửa hoặc xoá trong sheet `Repair Guide`. `[Img 1]` trong nội dung là vị trí ảnh thứ nhất của cột Image URL. Chữ đậm, màu trong ô không hiện lên trang.

## Thư và lịch chạy

Trang Notifications & Schedules (Superuser).

| Lịch | Giờ | Việc |
|---|---|---|
| Daily WIP Snapshot | 01:00 | Ghi số phiếu đang chờ vào `WIP_History`. Tắt thì Dashboard thiếu cột các ngày đó và không bù lại được |
| Daily Repair Report | 08:00 | Mỗi nhà máy một thư, chỉ gửi khi có To |
| New Code Notice | 22:00 | Chỉ gửi khi có mã mới |

- Google chạy trong khoảng một giờ sau giờ đã đặt, theo giờ Việt Nam.
- Tick **Daily report & charts** vừa bật báo cáo vừa quyết định nhà máy có hiện trên Dashboard hay không.
- Dòng Last run cho biết lần chạy gần nhất, kể cả lỗi.
- Mỗi nhà máy tối đa 50 người nhận (giới hạn một thư của Google), tổng danh sách tối đa 9KB. Nhiều người thì dùng địa chỉ mail nhóm.

## Nạp phiếu từ bản gốc

1. Trên bản gốc, vào trang tìm kiếm, bỏ trống khoảng ngày, tìm rồi xuất Excel.
2. Trong spreadsheet của hệ thống: **File > Import**, chọn file, chọn **Insert new sheet(s)** và **bỏ tick** "Convert text to numbers, dates, and formulas". Bước này giữ số 0 đầu của SN.
3. Đổi tên sheet vừa tạo thành `Import`.
4. Trong trình soạn thảo Apps Script, chạy hàm `importRepairExport` **một lần**. Chạy lần hai sẽ thêm trùng.
5. Kiểm số dòng trong log, rồi xoá sheet `Import`.

Thiếu cột hoặc ngày sai dạng thì hàm báo lỗi và không nạp dòng nào. Loại sửa chữa và 35 tên Location tiếng Trung được đổi sang tên mới; mã lỗi dạng cũ giữ nguyên. File đính kèm vẫn trỏ về Drive của bản gốc. Lịch sử WIP các ngày trước không có trong file xuất.

## Những gì đang công khai

- **Trang web**: ai có địa chỉ đều xem được toàn bộ phiếu, log, tên người phụ trách và email người sửa, không cần đăng nhập.
- **File đính kèm và ảnh hướng dẫn**: ai có link đều xem được, không sửa hay xoá được.
- **Spreadsheet**: riêng tư, trừ khi bạn chia sẻ. Đừng chia sẻ công khai vì có sheet `Permission`.

Hai điểm đầu giống bản gốc. Địa chỉ bị lộ thì tạo deployment mới và xoá cái cũ.

## Giới hạn của Google

| Giới hạn | Tài khoản thường | Workspace |
|---|---|---|
| Người nhận mail mỗi ngày | 100 | 1.500 |
| Tổng thời gian chạy của các lịch mỗi ngày | 90 phút | 6 giờ |
| Một lần chạy | 6 phút | 6 phút |
| Người gọi server cùng lúc | 30 | 30 |

Nguồn: trang Quotas của Apps Script, xem ngày 26/12/2026. Google có thể thay đổi. Ngoài ra một ô Sheets chứa tối đa 50.000 ký tự: log dài hơn sẽ bị từ chối, hãy đính kèm dạng file. Xuất Excel bị giới hạn 32.767 ký tự mỗi ô.

## Khi có sự cố

- Trang báo lỗi cho mọi người: mở **Executions** trong trình soạn thảo Apps Script để xem lỗi, kiểm quyền có bị thu hồi không.
- Dữ liệu bị sửa nhầm: **File > Version history** của spreadsheet.
- Nút xuất Excel hoặc biểu đồ thống kê không chạy: mạng đang chặn `cdnjs.cloudflare.com` hoặc `gstatic.com`.

## Sai khác có chủ đích so với bản gốc

- Ngôn ngữ: nhãn tiếng Anh kèm tooltip tiếng Việt; câu dài, thư, danh mục song ngữ. Tooltip không hiện trên màn hình cảm ứng.
- Font dòng tiêu đề đổi vì font cũ thiếu dấu tiếng Việt.
- Thêm menu cho các trang RMA, bản gốc có trang nhưng không có nút mở.
- Sửa hai lỗi của bản gốc: nút phân trang của danh sách phiếu chưa đóng; bấm gửi phiếu RMA lại khoá nhầm nút Import.
- Chữ trong bảng được hiện nguyên văn. Bản gốc coi chữ như `<C806…` là thẻ HTML nên hiện trống và cho phép chèn mã.
- Mở form sửa vẫn giữ Operator, Location đã bị gỡ khỏi Menu. Bản gốc để trống ô đó và lưu là mất.
- Sửa phiếu RMA không xoá các cột không có trên form. Tìm hướng dẫn được cả tiêu đề có ký tự `&`.
- Nạp Excel RMA đổi ngày về một dạng và giữ đủ chữ số của S/N dài.
- Người không đăng nhập không gọi được hàm cài đặt, chụp WIP và gửi thư.
- Múi giờ Việt Nam.
- Tiêu đề cột Excel xuất ra là song ngữ.

## Hạn chế đã biết

- Hai người cùng sửa một phiếu: người lưu sau ghi đè người lưu trước, không có cảnh báo.
- Phiếu được nhận theo số dòng. Đừng sắp xếp hoặc xoá dòng trong `Repair Data` khi có người đang mở form sửa.
- Nạp Excel RMA: ngày dạng chữ không rõ ngày hay tháng trước (`05/06/2026`) được giữ nguyên và đếm trong thông báo để kiểm tay.
- Trang thống kê vẽ xong rồi thu nhỏ cửa sổ thì có thể phải cuộn ngang; bấm Analyze để vẽ lại.
- Menu của Superuser xuống 2 hàng ở màn hình 1920 px.

## Các điểm suy luận

Backend của bản gốc không xem được. Các quy tắc đọc, tìm kiếm và thống kê suy ra từ dữ liệu thật. Những điểm dưới đây chỉ dựa vào giao diện hoặc do dự án tự chọn; thấy khác thực tế thì báo để sửa.

- Câu thông báo sau khi lưu.
- Nhiều SN cách nhau dấu phẩy thì tách mỗi SN một phiếu.
- Thêm file khi sửa thì link mới nối sau link cũ.
- Toàn bộ phần Superuser: luật đánh số mã, nội dung thư, giờ 08:00 và 22:00.
- Toàn bộ phần RMA: phiếu coi là xong khi TAC Status là `Finish` hoặc Status là Close; nạp Excel so theo S/N, RMA No. và Ufi RMA Case; tên cột nhận theo nhãn trên form.
- Log vượt giới hạn một ô thì báo lỗi, không cắt bớt.
- Bản dịch mã lỗi và bài hướng dẫn chưa có người trong nghề soát. Bản tiếng Trung nằm ở `tests/fixtures/original-catalog.json`.

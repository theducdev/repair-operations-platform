# Tiêu chí nghiệm thu

Áp dụng cho toàn bộ plan. Tên trang ghi theo bản gốc để đối chiếu; trên bản clone hiển thị theo bảng thuật ngữ ở phase 4.

## Quy tắc đạt / không đạt
- **Mức B (bắt buộc)**: không đạt thì chưa bàn giao.
- **Mức N (nên có)**: không đạt thì ghi rõ nguyên nhân, bạn quyết định nhận hay yêu cầu sửa.
- **Bàn giao khi**: 100% tiêu chí mức B đạt, mọi tiêu chí mức N không đạt đã được liệt kê, và bạn xác nhận.
- **Cách kiểm**: `T` unit test tự động (phase 5), `P` đối chiếu số liệu với bản gốc (phase 5), `S` script kiểm tĩnh (phase 1 và 4), `D` thao tác trên bản đã deploy (phase 6).
- **Bằng chứng**: kết quả lệnh, số liệu hoặc ảnh chụp cho từng mã, ghi vào `reports/acceptance-results.md`. Tiêu chí không có bằng chứng coi như chưa đạt.
- Thời gian: MAIL-07, MAIL-08 và DASH-08 phải chờ qua đêm, nên nghiệm thu kéo dài ít nhất 2 ngày lịch.

## 1. Truy cập và phân quyền

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| AUTH-01 | Mở URL: hộp đăng nhập hiện ngay. Vào bằng 訪客 thấy đúng 6 mục menu (Dashboard, 維修指南, 待結案清單, 搜尋引擎, Error Code, 進階統計); không có 新增維修單, RMA, 維護, 通知, nút sửa | D | B |
| AUTH-02 | Bỏ trống email rồi bấm đăng nhập: báo phải nhập email | D | B |
| AUTH-03 | Sai mật khẩu hoặc email lạ: báo sai, hộp đăng nhập vẫn mở, quyền không đổi; hai trường hợp cho cùng một thông báo | D | B |
| AUTH-04 | Editor đăng nhập đúng: báo thành công, hộp tự đóng, góc phải hiện email và vai trò; hiện 新增維修單, 3 mục RMA, nút ✏️; không có 維護, 通知 | D | B |
| AUTH-05 | Superuser đăng nhập: hiện thêm Error Code 維護 và 通知名單與排程 | D | B |
| AUTH-06 | Superuser đang ở trang 維護, đăng nhập lại bằng tài khoản Editor: hai mục đó biến mất, tự về Dashboard | D | B |
| AUTH-07 | Gọi thẳng mọi hàm ghi mà không kèm email/mật khẩu, hoặc kèm mật khẩu sai: bị từ chối, sheet không đổi | T, D | B |
| AUTH-08 | Xoá tài khoản khỏi sheet `Permission` khi người đó đang mở trang: lần lưu tiếp theo bị từ chối | D | B |
| AUTH-09 | Editor gọi thẳng hàm của 維護 và 通知: bị từ chối. 訪客 gọi hàm RMA: bị từ chối | T, D | B |
| AUTH-10 | Tải lại trang: phải đăng nhập lại; mật khẩu không được lưu trong trình duyệt | D | B |

## 2. Danh mục và dữ liệu khởi tạo

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| SEED-01 | Sau `setupSystem`: spreadsheet có đủ 8 tab `Repair Data`, `Master Report`, `Menu`, `ErrorCode_Test`, `ErrorCode_Defect`, `Repair Guide`, `WIP_History`, `Permission` | D | B |
| SEED-02 | Số dòng: Menu 173, Test code 327, Defect code 101, bài hướng dẫn 30; `Repair Data` và `Master Report` trống | S, D | B |
| SEED-03 | Ô chọn trên form: 3 nhà máy, 4 Build, 23 trạm, 4 Status, 9 Responsibility, 25 Category | D | B |
| SEED-04 | Chọn nhà máy thì danh sách Model và Operator đổi theo; chọn Category thì danh sách Location đổi theo. Số mục trùng bản gốc cho DCN và cho `CA1_Main_Board` | D, P | B |
| SEED-05 | Chạy `setupSystem` lần hai: từ chối, không tạo spreadsheet thứ hai | D | B |
| SEED-06 | Tài khoản Superuser đầu tiên đăng nhập được bằng mật khẩu in ở log | D | B |
| SEED-07 | 7 ảnh của 維修指南 hiện đủ trong cửa sổ ẩn danh; file nằm trong Drive của bạn, không trỏ về Drive bản gốc | D | B |

## 3. Tạo phiếu (新增維修單)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| NEW-01 | Thiếu một trong các trường bắt buộc (CM, SKU, SN, Station, Failure date, Test Failure Code, Failure log, Action, Status; thêm Model và Build với 機台): bị chặn, con trỏ nhảy tới ô thiếu, không sinh dòng mới | D | B |
| NEW-02 | 機台 đủ trường, Status on going: thêm đúng 1 dòng 24 cột; báo thành công; sau 3 giây form trống lại, Failure date về hôm nay, loại về 機台 | D | B |
| NEW-03 | 2 SN cách nhau dấu phẩy: 2 phiếu giống nhau trừ SN | T, D | B |
| NEW-04 | 小板: ẩn Model, Build, Location, Responsibility; phiếu lưu 4 cột đó trống | T, D | B |
| NEW-05 | Test Failure Code hoặc Defect code gõ tay ngoài danh mục: client xoá ô và báo; gọi thẳng server cũng bị từ chối | T, D | B |
| NEW-06 | Chọn Close: Finished date tự điền hôm nay và khoá; Operator, Category, Defect code, Root cause (thêm Location, Responsibility với 機台) thành bắt buộc, thiếu thì chặn | D | B |
| NEW-07 | Repair Day trên form tự tính: phiếu mở lấy hôm nay trừ ngày lỗi, Close lấy ngày xong trừ ngày lỗi, âm thì 0. Giá trị trong sheet trùng giá trị trên form | T, D | B |
| NEW-08 | Chọn Test code có bài hướng dẫn: hiện gợi ý 💡; bấm tên bài thì mở đúng bài | D | B |
| NEW-09 | Đính kèm 2 file: phiếu có 2 link, mở được ở cửa sổ ẩn danh. Tổng trên 20MB: bị chặn | D | B |
| NEW-10 | Bấm gửi hai lần liên tiếp: nút bị khoá trong lúc xử lý, chỉ ghi một lần | D | B |
| NEW-11 | SN trùng với phiếu đang mở: vẫn tạo được | T, D | B |
| NEW-12 | Cột thời điểm sửa cuối ghi giờ HCM, cột người sửa ghi email đang đăng nhập | D | B |

## 4. Sửa và đóng phiếu (歷史修正站)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| EDIT-01 | Mở sửa từ 待結案清單 và từ 搜尋引擎: mọi ô trên form trùng dữ liệu của dòng, đúng loại 機台/小板, link file cũ hiện đủ | D | B |
| EDIT-02 | Lưu mà không đổi gì: dòng chỉ đổi thời điểm sửa, người sửa, và Repair Day nếu phiếu đang mở | D | B |
| EDIT-03 | Lưu xong quay về đúng trang trước; từ 搜尋引擎 thì giữ nguyên trang kết quả đang xem. Nút quay lại không lưu gì | D | B |
| EDIT-04 | on going sang Pending: tổng WIP giữ nguyên, số theo trạng thái đổi | D | B |
| EDIT-05 | Đóng phiếu: rời 待結案清單, còn trong 搜尋引擎, Dashboard cộng 1 vào hôm nay | D | B |
| EDIT-06 | Mở lại phiếu đã Close: trở lại 待結案清單, Dashboard hôm nay trừ 1, ngày xong không tự mất | T, D | B |
| EDIT-07 | Phiếu mang Defect code dạng cũ `EC066_Bent Pin`: sửa và lưu được, mã giữ nguyên | T, D | B |
| EDIT-08 | Thêm file khi sửa: link mới nối vào sau link cũ | D | B |
| EDIT-09 | Sửa một phiếu ở giữa danh sách: mọi dòng khác trong sheet không đổi (so toàn sheet trước và sau) | D | B |
| EDIT-10 | Editor sửa được phiếu của nhà máy khác | D | B |
| EDIT-11 | Gọi thẳng server với số dòng 0, 1, vượt dòng cuối hoặc không phải số: bị từ chối | T | B |

## 5. Danh sách chưa đóng (待結案清單)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| WIP-01 | Chỉ có phiếu chưa Close; `close` viết thường cũng bị loại; cùng tập và cùng thứ tự với bản gốc trên cùng dữ liệu | T, P | B |
| WIP-02 | Thẻ tổng: mỗi nhà máy một thẻ, chia theo loại rồi theo trạng thái, có dòng tổng; tổng các thẻ bằng số dòng của bảng | D | B |
| WIP-03 | Mỗi bộ lọc (loại, nhà máy, Model, Status, Operator, khoảng ngày lỗi) thu hẹp cả thẻ lẫn bảng; lọc kết hợp là AND | D | B |
| WIP-04 | 5 kiểu tìm cho đúng kết quả; mã lỗi nhận nhiều giá trị cách nhau dấu phẩy | D | B |
| WIP-05 | 15 dòng mỗi trang; nút trước bị khoá ở trang 1, nút sau bị khoá ở trang cuối; console không có lỗi sau khi vẽ bảng | D | B |
| WIP-06 | Cột Repair Day bằng hôm nay trừ ngày lỗi | D | B |
| WIP-07 | Không có phiếu nào: báo không có dữ liệu, ẩn phân trang | D | B |
| WIP-08 | Xuất Excel: đủ mọi dòng đang lọc chứ không chỉ trang hiện tại, 15 cột | D | B |

## 6. Tìm kiếm và xuất Excel (搜尋引擎)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| SRCH-01 | Mở trang: khoảng ngày mặc định là 30 ngày gần nhất | D | B |
| SRCH-02 | Kết quả trùng bản gốc trên cùng dữ liệu: 5 kiểu tìm, 3 khoảng ngày, lọc nhà máy, Model, Status, loại | P | B |
| SRCH-03 | Hiện số kết quả; không có thì báo không tìm thấy | D | B |
| SRCH-04 | Bảng 22 cột đúng thứ tự bản gốc; cột cuối là người sửa | D | B |
| SRCH-05 | Nhảy trang với số ngoài khoảng: báo lỗi, giữ trang hiện tại | D | B |
| SRCH-06 | Xuất Excel 23 cột, đủ mọi dòng kết quả; SN giữ số 0 đầu; log nhiều dòng còn nguyên; tiêu đề cột, tên file, tên sheet song ngữ | D | B |

## 7. Từ điển mã lỗi (Error Code)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| DICT-01 | 4 kiểu xem với số cột 7 / 4 / 4 / 4; 327 Test code và 101 Defect code | D | B |
| DICT-02 | Tìm mờ lọc ngay khi gõ, không phân biệt hoa thường; không có kết quả thì báo | D | B |
| DICT-03 | Kiểu xem CMD và từ khoá: mỗi lệnh, mỗi từ khoá một dòng; số dòng trùng bản gốc | P | B |
| DICT-04 | Nút tải lại lấy được mã vừa tạo | D | B |
| DICT-05 | Cột không dịch (mã, tên流程, 異常描述, nhãn, CMD, từ khoá) trùng tuyệt đối với bản gốc | T | B |

## 8. Hướng dẫn sửa chữa (維修指南)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| GUIDE-01 | 30 bài; nhãn màu theo 3 loại; mã lỗi gắn với bài hiện dạng thẻ; bảng gợi ý có 9 mã như bản gốc | T, D | B |
| GUIDE-02 | Lọc theo loại; tìm theo tiêu đề, nội dung, mã lỗi | D | B |
| GUIDE-03 | Ảnh hiện đúng vị trí trong bài; bấm vào mở ảnh gốc | D | B |
| GUIDE-04 | 訪客 không thấy nút thêm bài | D | B |
| GUIDE-05 | Thêm bài: thiếu loại, tiêu đề hoặc nội dung thì chặn; loại 異常排除說明 chưa chọn mã thì chặn | D | B |
| GUIDE-06 | Dán ảnh từ clipboard: ký hiệu ảnh chèn tại con trỏ; xoá ảnh thì các ký hiệu được đánh số lại; tối đa 10 ảnh | D | B |
| GUIDE-07 | Bài mới hiện ngay; ảnh đúng chỗ; ảnh không được nhắc tới nằm cuối bài; người tạo và thời điểm đúng | D | B |
| GUIDE-08 | Bài mới loại 異常排除說明 làm gợi ý 💡 xuất hiện ở form phiếu cho mã đã chọn | D | B |
| GUIDE-09 | Nội dung bài chứa thẻ HTML hoặc `<script>`: hiện ra dạng chữ, không chạy | T, D | B |

## 9. Thống kê (進階統計與分析)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| STAT-01 | 5 biểu đồ đúng loại và thứ tự như bản gốc | D | B |
| STAT-02 | Số liệu 5 nhóm trùng bản gốc trên cùng dữ liệu: không lọc, lọc DCN, lọc CBT, 3 khoảng ngày | P | B |
| STAT-03 | Tổng của biểu đồ trạm bằng số phiếu có ngày lỗi trong khoảng (đếm ở 搜尋引擎) | D | B |
| STAT-04 | Hiệu suất chia 3 nhóm theo Repair Day đã lưu: dưới 3, từ 3 đến 5, trên 5 | T, P | B |
| STAT-05 | Khoảng không có phiếu: cả 5 ô báo không có dữ liệu, không giữ biểu đồ cũ | D | B |

## 10. Dashboard và chụp WIP

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| DASH-01 | 4 thẻ cho nhà máy đang chọn: WIP 機台, hoàn thành 機台, WIP 小板, hoàn thành 小板 | D | B |
| DASH-02 | Số chờ sửa hôm nay trên thẻ và trên tab bằng số ở 待結案清單 của đúng nhà máy và loại | D | B |
| DASH-03 | Số hoàn thành hôm nay và 7 ngày bằng số phiếu Close theo Finished date; chuỗi hoàn thành trùng bản gốc trên cùng dữ liệu | D, P | B |
| DASH-04 | Trục ngày chạy từ cùng ngày hai tháng trước tới hôm nay; cột hôm nay viền đậm; ngày không có bản chụp thì không có cột | T, D | B |
| DASH-05 | Sửa ngưỡng cảnh báo thì vẽ lại; khôi phục về 10 / 20 / 30 | D | B |
| DASH-06 | 機台 WIP lớn hơn 30: hiện nhãn High WIP trên tab và thẻ | D | B |
| DASH-07 | Ngưỡng đã sửa và nhà máy đã chọn được nhớ sau khi tải lại trang | D | N |
| DASH-08 | Lịch 01:00 tự chạy: `WIP_History` có 2 dòng cho mỗi nhà máy; hôm sau cột hôm qua bằng số đã chụp và không đổi khi sửa phiếu sau đó | D | B |
| DASH-09 | Chạy chụp hai lần trong ngày: không nhân đôi dòng | T | B |
| DASH-10 | Cửa sổ từ 800 px trở xuống: 4 thẻ xếp một cột, biểu đồ vẽ lại vừa khung | D | B |
| DASH-11 | Nhà máy hiện trên Dashboard đúng bằng các nhóm bật 維修日報與圖表; bỏ tick thì tab biến mất | D | B |
| DASH-12 | Không nhóm nào bật: hiện thông báo hướng dẫn thay cho biểu đồ | D | B |

## 11. Quản lý mã lỗi (Error Code 維護)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| MGR-01 | Defect code: mã tự sinh bằng số lớn nhất cộng 1 (`EC102` trên dữ liệu seed); tạo xong hiện ở từ điển và ô chọn của form phiếu | T, D | B |
| MGR-02 | Trùng mô tả, kể cả khác hoa thường hoặc khoảng trắng: bị chặn ở client và server | T, D | B |
| MGR-03 | Test code ở流程 có sẵn: lấy số thứ tự kế tiếp; trang hiện danh sách mã đã có của流程 đó | T, D | B |
| MGR-04 | 流程 mới: lấy số流程 kế tiếp của chữ cái, mã bắt đầu `-0001`; trùng tên流程 thì chặn | T, D | B |
| MGR-05 | Trùng mô tả ở流程 khác: hỏi xác nhận, đồng ý thì tạo | T, D | B |
| MGR-06 | Nhiều CMD và từ khoá: sheet lưu dạng `[a][b]`; hiện đúng ở hai kiểu xem của từ điển; chuỗi chứa `][` bị chặn | T, D | B |
| MGR-07 | Hai lời gọi tạo mã cùng lúc: ra 2 mã khác nhau | D | B |

## 12. Thông báo và thư (通知名單與排程)

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| MAIL-01 | Trang hiện nhóm DCN và CBT; thêm, sửa, xoá nhóm và người nhận; có dấu báo chưa lưu; tải lại khi chưa lưu thì hỏi xác nhận | D | B |
| MAIL-02 | Lưu với email sai định dạng, tên nhóm trống hoặc trùng: báo lỗi, không lưu | T, D | B |
| MAIL-03 | Mỗi lịch: bật thì trạng thái là đã bật và có đúng 1 trigger; bật lại vẫn 1; tắt thì 0 | D | B |
| MAIL-04 | Gửi thử 日報: 1 thư về hộp thư người bấm; tiêu đề đúng mẫu; có 2 biểu đồ; số trong thư bằng số trên Dashboard | D | B |
| MAIL-05 | 機台 WIP lớn hơn 30: tiêu đề và thân thư có cảnh báo High WIP; từ 30 trở xuống thì không | T, D | B |
| MAIL-06 | Gửi thử 通知: 1 thư kèm Excel 2 sheet, đủ toàn bộ Test code và Defect code | D | B |
| MAIL-07 | Lịch 日報 thật, người nhận là hộp thư của bạn: sáng hôm sau mỗi nhà máy bật 日報 đúng 1 thư; nhóm không có người nhận thì không gửi | D | B |
| MAIL-08 | Lịch 通知 thật: ngày có mã mới gửi 1 thư; ngày không có thì không gửi và trạng thái ghi rõ; mã đã báo không lặp lại hôm sau | D | B |
| MAIL-09 | Một người nằm ở 2 nhóm: chỉ nhận 1 thư 通知 | T | B |
| MAIL-10 | Suốt quá trình nghiệm thu không thư nào tới địa chỉ ngoài hộp thư của bạn | D | B |

## 13. RMA / Master Report

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| RMA-01 | 3 mục menu RMA hiện với Editor, ẩn với 訪客 | D | B |
| RMA-02 | Nhập phiếu RMA với 2 S/N: 2 dòng ở `Master Report`, đúng thứ tự 69 cột | T, D | B |
| RMA-03 | MR 待結案清單: thẻ tổng theo Location; lọc theo Location và S/N; phiếu TAC Status `Finish` hoặc đã Close không hiện | T, D | B |
| RMA-04 | MR Search: lọc Location, khoảng Request date (mặc định 30 ngày), TAC Status, S/N, Ufi RMA Case, Model, Part Number | T, D | B |
| RMA-05 | Sửa phiếu MR: mọi ô trên form trùng dữ liệu của dòng; lưu đúng dòng; quay về trang trước | D | B |
| RMA-06 | Nạp Excel: tự nhận dòng tiêu đề ở dòng 1 hoặc dòng 2; đọc mọi sheet; lần đầu thêm mới, nạp lại cùng file thì cập nhật và không sinh dòng trùng; dòng thiếu S/N bị bỏ qua và được báo số lượng | T, D | B |
| RMA-07 | Phiếu RMA không lẫn vào 待結案清單, 搜尋引擎 và Dashboard của phiếu sửa chữa | D | B |

## 14. Nạp dữ liệu từ bản gốc

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| IMP-01 | Nạp file Excel đúng định dạng xuất của trang 搜尋引擎 bản gốc (23 cột): số dòng nạp bằng số dòng của file | D | B |
| IMP-02 | 2 loại sửa chữa và 35 Location đổi sang chuỗi mới, mở sửa thấy Location được chọn đúng; giá trị ngoài bảng đổi giữ nguyên; mã lỗi dạng cũ giữ nguyên | T, D | B |
| IMP-03 | SN có số 0 đầu, log nhiều dòng, chữ bắt đầu bằng `=` giữ nguyên văn sau khi nạp | T, D | B |
| IMP-04 | File thiếu cột: báo tên cột thiếu, không nạp dòng nào | T | B |
| IMP-05 | Sau khi nạp: phiếu mở hiện ở 待結案清單 và Dashboard hôm nay; 進階統計 có số | D | B |
| IMP-06 | Người không phải chủ script không gọi được công cụ nạp | D | B |

## 15. Ngôn ngữ và giao diện

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| LANG-01 | Không còn chữ Hán trong mã, danh mục và trên 14 trang, trừ 7 tên người phụ trách | S, D | B |
| LANG-02 | Menu, nút, nhãn form, bộ lọc, tiêu đề cột, thẻ Dashboard chỉ ghi tiếng Anh; tiêu đề trang và đoạn hướng dẫn ghi `English (Tiếng Việt)`; dùng từ đúng bảng thuật ngữ | S, D | B |
| LANG-03 | Mọi thông báo lỗi, thông báo thành công, hộp xác nhận (kể cả chuỗi do server trả về) đều song ngữ | D | B |
| LANG-04 | Thư và file Excel xuất song ngữ | D | B |
| LANG-05 | Sau khi dịch: lệnh, log, mã linh kiện, con số trong danh mục còn nguyên; số dòng danh mục không đổi; ô trống vẫn trống | S | B |
| LANG-06 | Mọi dòng frontend khác bản gốc đều là dòng có chữ cần dịch, hoặc thuộc các sai khác có chủ đích liệt kê ở phase 1 | S | B |
| LANG-07 | Ở 1920 px và 1366 px: menu, thanh lọc, tiêu đề bảng, hộp đăng nhập, thẻ Dashboard không tràn, không che nhau | D | B |
| LANG-08 | CSS trùng bản gốc trừ 1 dòng font tiêu đề; cây thẻ (thẻ, id, class) của 14 trang trùng bản gốc trừ 4 nút menu RMA và script tooltip; ảnh chụp từng trang đặt cạnh bản gốc cho thấy cùng cấu trúc, màu, thứ tự cột và vị trí nút | S, D | B |
| LANG-09 | Mở và đi qua cả 14 trang: console không có lỗi | D | B |
| LANG-10 | Chạy được trên Chrome và Edge bản hiện hành | D | N |
| LANG-11 | Rê chuột vào menu, nút, nhãn form, bộ lọc, tiêu đề cột, thẻ Dashboard (kể cả phần vẽ sau khi tải dữ liệu): hiện tooltip tiếng Việt đúng bảng thuật ngữ; tooltip số liệu của biểu đồ vẫn hiện | S, D | B |
| LANG-12 | Ở 1920 px, menu của Editor nằm trên 1 hàng | D | N |
| LANG-13 | Ở 1920 px, thanh lọc của 待結案清單 và 搜尋引擎 có số hàng không nhiều hơn bản gốc | D | N |

## 16. Toàn vẹn dữ liệu

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| DATA-01 | SN `000123` giữ số 0 đầu ở sheet, bảng, form sửa và Excel | D | B |
| DATA-02 | Chữ bắt đầu bằng `=`, `+`, `-`, `@` được lưu thành chữ, không thành công thức | T, D | B |
| DATA-03 | Log 20.000 ký tự nhiều dòng: lưu, hiện, mở sửa lại đều nguyên vẹn. Vượt giới hạn một ô của Sheets thì báo lỗi rõ ràng, không cắt bớt âm thầm | T, D | B |
| DATA-04 | Ký tự `<`, `>`, `&`, dấu nháy, tiếng Việt có dấu, chữ Hán: lưu và đọc lại y nguyên ở bảng, form sửa và Excel | T, D | B |
| DATA-05 | Ngày lưu dạng `yyyy/M/d`; thời điểm sửa dạng `yyyy/MM/dd HH:mm:ss` theo giờ HCM | T, D | B |
| DATA-06 | 5 lời gọi tạo phiếu đồng thời: đủ 5 dòng, không dòng nào đè dòng nào | D | B |
| DATA-07 | Quản trị viên thêm Model, Operator, mã lỗi trực tiếp trong sheet: hiện trên trang sau khi tải lại, không cần sửa code | D | B |

## 17. Bảo mật

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| SEC-01 | 訪客 và Editor không gọi được từ trình duyệt các hàm: `setupSystem`, nạp dữ liệu, chụp WIP, hai hàm gửi thư theo lịch | D | B |
| SEC-02 | Lưu `<img src=x onerror=alert(1)>` vào SN, Model, Root cause, Remark: hiện dạng chữ ở mọi bảng, thẻ tổng và trang MR; không có mã nào chạy | D | B |
| SEC-03 | Không hàm nào trả về mật khẩu hoặc nội dung sheet `Permission` | T, D | B |
| SEC-04 | Gọi hàm sửa phiếu với tên sheet khác `Repair Data`: bị từ chối, các sheet khác không đổi | T | B |
| SEC-05 | File đính kèm và ảnh: người có link chỉ xem được, không sửa, không xoá được | D | B |
| SEC-06 | Spreadsheet không chia sẻ công khai; chỉ chủ sở hữu và người được cấp mới mở được | D | B |
| SEC-07 | Mật khẩu không xuất hiện trong log của Apps Script, trừ mật khẩu khởi tạo in một lần lúc setup | D | B |

## 18. Hiệu năng

Đo trên bản đã deploy với 11.000 phiếu giả sinh bằng script, xoá sau khi đo. Thời gian trên bản gốc đo bằng cùng thao tác đọc.

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| PERF-01 | Mở trang tới lúc Dashboard vẽ xong, tải 待結案清單, tìm không điều kiện (trả về toàn bộ 11.000 dòng), 進階統計 toàn bộ: đều hoàn tất, không lỗi hết thời gian | D | B |
| PERF-02 | 4 thao tác đọc trên không chậm hơn 1,5 lần thời gian đo được ở bản gốc | D | N |
| PERF-03 | Lưu một phiếu khi sheet có 11.000 dòng: hoàn tất, thời gian đo được ghi vào kết quả nghiệm thu | D | B |
| PERF-04 | Xuất Excel 11.000 dòng từ 搜尋引擎: tạo được file, mở được | D | B |
| PERF-05 | Nạp 11.000 dòng bằng công cụ nạp trong một lần chạy, không vượt giới hạn thời gian của Apps Script | D | B |

## 19. Bàn giao

| Mã | Tiêu chí | Kiểm | Mức |
|---|---|---|---|
| HAND-01 | Có `README.md`, `docs/deployment-guide.md`, `docs/admin-guide.md`, `docs/api-contract.md`, `docs/glossary-en-vi.md` | S | B |
| HAND-02 | Làm theo `docs/admin-guide.md`, quản trị viên tự thêm được tài khoản Editor, đổi mật khẩu, thêm một Model vào Menu | D | B |
| HAND-03 | Đã thử cập nhật một bản mới mà URL không đổi | D | B |
| HAND-04 | Dữ liệu thử đã dọn: phiếu, phiếu RMA, mã thử, bài hướng dẫn thử, file thử trên Drive, bản chụp WIP thử; mã Defect kế tiếp vẫn là `EC102` | D | B |
| HAND-05 | Hai lịch gửi thư tắt và danh sách người nhận trống; lịch chụp WIP bật | D | B |
| HAND-06 | Bạn đã đổi mật khẩu Superuser khởi tạo | D | B |
| HAND-07 | `node --test tests/` và hai script kiểm chạy qua trên máy bạn theo README | T, S | B |
| HAND-08 | Tài liệu ghi rõ: danh sách sai khác có chủ đích so với bản gốc, các điểm suy luận, những gì đang công khai theo link, và các tiêu chí mức N không đạt | S | B |

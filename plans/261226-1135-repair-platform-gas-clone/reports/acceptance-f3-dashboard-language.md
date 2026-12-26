# Nghiệm thu F3: thống kê, Dashboard, ngôn ngữ, SEC-02

Bản deploy @2, ngày 26/12/2026. Chrome (chrome-devtools) và Edge 159 headless. Dữ liệu giả ở nhà máy CBT, SN tiền tố `F3-` (47 phiếu, 38 dòng WIP_History, 1 phiếu RMA `F3-R…`). Chưa xoá: xoá dòng sẽ làm lệch số dòng của các tester khác.

| Mã | Kết quả | Bằng chứng |
|---|---|---|
| STAT-01 | Đạt | 5 biểu đồ: Failure Station Ratio, Responsibility (donut 0,4), Repair Effeciency (3D), All Category (3D), Location (3D); cùng thứ tự với ảnh bản gốc |
| STAT-02 | Đạt (P) | Đối chiếu trong trang bản gốc của tester chính: nhóm statistics 35/35 khớp trên 10.781 phiếu. F3 không chạy lại |
| STAT-03 | Đạt | Tổng cả 5 biểu đồ = 47; tìm kiếm cùng khoảng ngày = 47 |
| STAT-04 | Đạt | Biểu đồ 16 / 10 / 21, đếm lại từ Repair Day đã lưu 16 / 10 / 21 |
| STAT-05 | Đạt | Tháng 01/2019: cả 5 ô "No data (Không có dữ liệu)", 0 svg |
| DASH-01 | Đạt | 4 thẻ CBT đúng thứ tự |
| DASH-02 | Đạt | Tab và thẻ 34 máy (21/8/5), 4 bo (2/1/1); danh sách chưa đóng cho cùng số |
| DASH-03 | Đạt | Hôm nay 2, 7 ngày 6; đếm từ phiếu Close cũng 2 và 6. Chuỗi so với bản gốc: 9/9 (tester chính) |
| DASH-04 | Đạt | 26/10 đến 26/12, 62 ngày; 1 cột viền đậm; ngày 19/12 không có bản chụp thì trống, tooltip "Open: no record" |
| DASH-05 | Đạt | 5/15/25 vẽ lại 3 đường; Reset về 10/20/30 |
| DASH-06 | Đạt | CBT 34: có ⚠ trên tab và "High WIP" trên thẻ; DCN 8 cùng lúc đó: không có |
| DASH-07 | Đạt | Sau khi tải lại: 7/17/27 và tab CBT còn nguyên |
| DASH-09 | Không kiểm ở đây | Thuộc unit test (T) |
| DASH-10 | Đạt | 780 px: một cột 717 px, 4 svg rộng đúng bằng khung (715 px) |
| LANG-01 | Đạt | Quét chữ trên 14 trang: chỉ 7 tên người, và chữ do tester khác nhập (`<C806短路>`) |
| LANG-02 | Đạt | Đọc ảnh các trang; script kiểm thuật ngữ đạt |
| LANG-03 | Đạt | Đọc mọi chuỗi lỗi/thành công trong gas/*.gs: đều song ngữ; dò alert/confirm trong *.html: không có chuỗi nào thiếu tiếng Việt |
| LANG-07 | Đạt, có ghi chú | 1920 và 1366: không nhãn, nút, th, thanh lọc nào tràn hay che nhau; hộp đăng nhập nằm trọn. Ghi chú: đang ở 1920 đã vẽ biểu đồ thống kê rồi thu cửa sổ về 1366 thì trang đó cuộn ngang (1825 px); mở thẳng ở 1366 thì không. CSS và cách vẽ trùng bản gốc; chưa thử thao tác này trên bản gốc |
| LANG-08 | Đạt | 6 trang khách và form tạo phiếu đặt cạnh bản gốc: cùng cấu trúc, màu, thứ tự cột, vị trí nút. Trang Superuser và RMA không có ảnh gốc; dựa vào script so cây thẻ |
| LANG-09 | Đạt | 0 lỗi console, 0 exception qua 14 trang |
| LANG-10 | Đạt | Edge 159: đăng nhập, Dashboard 4 svg, tìm kiếm 48, danh sách 15 dòng, 5 biểu đồ, 30 bài, 327 mã; 0 exception |
| LANG-11 | Chưa đạt trên bản @2, đã sửa trong mã | Thiếu duy nhất tooltip khi rê vào tên nhà máy trên tab Dashboard. Đã thêm 2 mục vào `script-tooltips.html`; cần push rồi kiểm lại. SVG không bị gắn tooltip đè |
| LANG-12 | Đạt | Editor: 1 hàng ở 1920 (2 hàng ở 1366). Superuser: 2 hàng ở 1920 |
| LANG-13 | Đạt | Hai thanh lọc cao 138 px ở 1920 và 184 px ở 1366, bằng bản gốc |
| SEC-02 | Đạt | Lưu mã `<img … onerror>` vào SN, Model, Root cause, Remark và phiếu RMA: hiện dạng chữ ở 4 bảng và form sửa. Vẽ thẻ tổng, bảng với mọi trường là mã đó (dữ liệu nạp trong trang): 0 thẻ img, 0 alert, link đính kèm không chèn được thuộc tính |

Ảnh bản clone: `reports/screenshots/`. Ảnh bản gốc có dữ liệu thật nên chỉ để ở thư mục tạm.

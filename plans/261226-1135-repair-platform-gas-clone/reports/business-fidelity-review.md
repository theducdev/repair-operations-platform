# Rà nghiệp vụ: plan có cho ra bản clone chuẩn như bản gốc không

**Ngày**: 2026-12-26. **Cách rà**: đọc lại toàn bộ mã frontend gốc theo từng luồng, rồi kiểm các quy tắc ghi bằng số liệu thật (10.781 phiếu, chỉ đọc, chỉ lấy số đếm). Không ghi gì lên bản gốc.

## Kết luận
- Các luồng đọc (tìm kiếm, 待結案, thống kê, Dashboard, từ điển, hướng dẫn) khớp bản gốc, có số liệu chứng minh.
- Luồng ghi phiếu: plan cũ và bản nháp lệch bản gốc ở 3 điểm (mục "Đã sửa"). Các quy tắc còn lại khớp với dữ liệu.
- Superuser, mail, RMA: không có gì để đối chiếu; làm theo frontend.

## Bảng đối chiếu

| # | Nghiệp vụ | Bằng chứng trên bản gốc | Plan |
|---|---|---|---|
| 1 | Đăng nhập, vai trò | Gọi `getUserRole` 3 kiểu: 訪客, sai mật khẩu → 檢視者, đúng → 編輯者 | Khớp |
| 2 | 機台 / 小板 | 365 / 365 phiếu 小板 không có Model, Build, Location, Responsibility | Khớp |
| 3 | Trường bắt buộc khi Close | 500 phiếu gần nhất: 0 phiếu Close thiếu trường bắt buộc | Khớp |
| 4 | Mã lỗi khi tạo phiếu phải thuộc danh mục | 500 phiếu gần nhất: 0 Test code ngoài danh mục | Khớp |
| 5 | Mã lỗi khi sửa phiếu | 10.415 phiếu mang Defect code dạng cũ `EC066_Bent Pin`; 3 phiếu được sửa sau ngày đổi định dạng (10/12) vẫn giữ dạng cũ | **Plan cũ sai**, đã sửa |
| 6 | Phiếu lưu nguyên chuỗi nhãn mã lỗi | 17 phiếu giữ nhãn cũ sau khi mô tả mã bị đổi | Khớp |
| 7 | Mỗi phiếu một Test code | 0 phiếu có 2 mã | Khớp |
| 8 | Nhiều SN tách thành nhiều phiếu | 1 / 10.781 phiếu có dấu phẩy trong SN | Khớp (suy luận hợp dữ liệu) |
| 9 | Trùng SN | 1.275 SN có hơn một phiếu; 1 SN đang mở 2 phiếu cùng lúc | Khớp: không chặn trùng |
| 10 | Repair day | Phiếu mở: 49 / 49 bằng ngày sửa cuối trừ ngày lỗi. Phiếu Close: 300 / 300 gần nhất bằng ngày xong trừ ngày lỗi, âm thì 0 | Khớp |
| 11 | Ngày xong | 9 phiếu ngày xong trước ngày lỗi; 2 phiếu Close không có ngày xong; 1 phiếu mở có ngày xong | Bổ sung: server không chặn, không tự xoá |
| 12 | Quyền theo nhà máy | Dữ liệu vai trò không có trường nhà máy; có 1 phiếu CBT do tài khoản DCN lưu | Khớp: Editor sửa mọi nhà máy (bằng chứng mỏng) |
| 13 | 待結案清單 | 49 = 38 + 6 + 5; `close` viết thường cũng bị loại | Khớp |
| 14 | 搜尋引擎 | 365 / 365 theo Failure date; `close` 4 và `Close` 10.728; mã lỗi tách dấu phẩy 254 + 72 = 326 | Khớp |
| 15 | 進階統計 | 4 nhóm khớp tuyệt đối; hiệu suất 290 / 41 / 34 theo Repair day đã lưu | Khớp |
| 16 | Dashboard | Số hoàn thành khớp 62 ngày × 2 nhà máy × 2 loại; 212 dòng lịch sử = 53 ngày × 2 × 2 | Khớp |
| 17 | Chữ có ký tự `<` | 11 phiếu có Root cause dạng `<C806…`; bản gốc lưu nguyên | **Plan cũ sai**, đã sửa |
| 18 | Root cause nhiều dòng | 535 phiếu | Bổ sung: giữ xuống dòng |
| 19 | File đính kèm | Link mở được khi không đăng nhập (HTTP 200) | **Plan cũ thiếu**, đã sửa |
| 20 | 維修指南 | 30 bài, HTML chỉ có `<br>` và ảnh; bảng gợi ý 9 mã; ảnh công khai | Khớp |
| 21 | Error Code từ điển | 327 và 101 dòng, 4 kiểu xem | Khớp |
| 22 | Superuser, mail, RMA | Không quan sát được | Theo frontend |

## Đã sửa trong plan
1. **Sửa phiếu không ép mã lỗi theo danh mục** (dòng 5). Plan cũ kiểm danh mục ở mọi lần ghi, nên phiếu cũ nạp từ bản gốc sẽ không sửa được. Nay chỉ kiểm khi tạo mới, đúng như frontend gốc.
2. **Không gỡ thẻ HTML khỏi chữ người dùng nhập** (dòng 17). Bản nháp gỡ mọi thứ giống thẻ, sẽ làm mất chữ như `<C806短路>`. Nay lưu nguyên văn. Để chữ đó không bị trình duyệt hiểu thành thẻ (bản gốc đang bị: ô hiện trống, và ai có quyền Editor đều chèn được mã chạy trên máy người khác), các ô bảng được escape khi vẽ. Đây là sai khác có chủ đích so với mã gốc.
3. **File đính kèm chia sẻ "ai có link đều xem được"** (dòng 19). Người dùng đăng nhập bằng 通行密碼 chứ không bằng tài khoản Google, nên thiếu bước này thì không ai mở được file.

## Không kiểm chứng được
- Chuỗi thông báo thành công khi lưu, vì không ghi lên bản gốc.
- Toàn bộ phần Superuser (維護, 通知, thư) và RMA.
- Bản gốc có hàm `richTextToHTML`: có thể bài hướng dẫn soạn thẳng trong sheet được giữ chữ đậm, màu. 30 bài hiện có không dùng định dạng nào nên bản clone không hỗ trợ; nói nếu bạn cần.

## Sai khác có chủ đích so với bản gốc
- Sửa lỗi JS phân trang 待結案清單.
- 4 nút menu RMA.
- Escape chữ khi vẽ bảng (mục "Đã sửa" số 2).
- Chặn gọi ẩn danh vào hàm quản trị và hàm gửi mail.
- Ngôn ngữ: nhãn tiếng Anh kèm tooltip tiếng Việt, câu dài và danh mục song ngữ; 35 giá trị Location và 2 loại sửa chữa đổi chuỗi, có bảng đổi khi nạp dữ liệu từ bản gốc.
- 7 ảnh hướng dẫn nằm trên Drive của bạn thay vì Drive bản gốc.

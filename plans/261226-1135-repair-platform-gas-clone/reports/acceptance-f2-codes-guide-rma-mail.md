# Nghiệm thu F2: danh mục, từ điển, hướng dẫn, mã lỗi, RMA, danh sách mail

26/12/2026, 13:05-13:20, trên URL đã deploy, thao tác bằng handler của trang trong trình duyệt. So với bản gốc bằng dữ liệu đã tải sẵn (chỉ đọc). Không gửi thư nào.

**Tổng: 35 đạt, 2 không đạt (SEED-07, GUIDE-03), 1 không chạy ở lượt này (DICT-05). Ngoài ra có 1 lỗi thuộc NEW-08.**

| Mã | Kết quả | Bằng chứng |
|---|---|---|
| SEED-01 | Đạt | Đủ 8 tab bắt buộc |
| SEED-02 | Đạt | Menu 173, Test 327, Defect 101, hướng dẫn 30. Ngay sau setup `Repair Data` và `Master Report` chỉ có dòng tiêu đề |
| SEED-03 | Đạt | 3 nhà máy, 4 Build, 23 trạm, 4 Status, 9 Responsibility, 25 Category |
| SEED-04 | Đạt | Model/Operator: DCN 35/6, CBT 18/7, CTU 43/0. Location của cả 25 Category (CA1 có 59) trùng bản gốc |
| SEED-07 | **Không đạt** | 6/7 ảnh hiện khi mở ẩn danh. Ảnh `1uhoZYiifTRcxZWTcvIkasCjiq5nkMlOm` trả 404 (xem lỗi 1). Cả 7 link trỏ tới bản chép, không trỏ về Drive gốc |
| DICT-01 | Đạt | Cột 7/4/4/4; 327 và 101 dòng. CMD và từ khoá hiện 500 dòng đầu cùng dòng báo giới hạn, đúng mã gốc |
| DICT-02 | Đạt | `MeMoRy` và `memory` cùng 4 dòng (bản gốc 4); không có kết quả thì báo |
| DICT-03 | Đạt | CMD 645, từ khoá 582, bằng bản gốc |
| DICT-04 | Đạt | Tạo thêm 2 mã qua server, bấm Reload: 102 lên 104 dòng |
| DICT-05 | Không chạy ở lượt này | Kiểm bằng unit test `tests/catalog-output.test.js` |
| GUIDE-01 | Đạt | 30 bài (10/9/11), 3 màu nhãn khác nhau, 14 thẻ mã, bảng gợi ý 9 mã như bản gốc |
| GUIDE-02 | Đạt | Lọc loại 10/9/11; tìm theo tiêu đề, nội dung, mã đều đúng. Từ khoá chứa `&` thì không (lỗi 2) |
| GUIDE-03 | **Không đạt** | Vị trí ảnh và link mở ảnh đúng; 1 ảnh không hiện (lỗi 1) |
| GUIDE-04 | Đạt | 訪客 không thấy nút thêm bài |
| GUIDE-05 | Đạt | Chặn đúng khi thiếu loại, tiêu đề, nội dung, mã |
| GUIDE-06 | Đạt | Dán 3 ảnh ra `[Img 1][Img 2][Img 3]` tại con trỏ; xoá ảnh 1 thì đánh số lại; ảnh thứ 11 bị chặn. Dán bằng ClipboardEvent giả lập |
| GUIDE-07 | Đạt | Bài hiện ngay, 2 ảnh đúng chỗ, ảnh không nhắc tới nằm cuối, người tạo và giờ đúng |
| GUIDE-08 | Đạt | Gợi ý xuất hiện ở form cho mã đã chọn. Bấm mở bài thì hỏng nếu tiêu đề có ký tự đặc biệt (lỗi 2) |
| GUIDE-09 | Đạt | `<script>` và `<img onerror>` hiện dạng chữ, không chạy |
| MGR-01 | Đạt | EC102 tạo được, có trong từ điển và ô chọn |
| MGR-02 | Đạt | `  bent   PIN ` bị chặn ở client; server cũng chặn |
| MGR-03 | Đạt | F01 có 2 mã, mã mới F01-0003; danh sách mã đã có hiện đúng |
| MGR-04 | Đạt | Quy trình mới F42-0001; trùng tên bị chặn ở client và server |
| MGR-05 | Đạt | Hỏi xác nhận; từ chối thì không tạo, đồng ý thì tạo |
| MGR-06 | Đạt | Sheet lưu `[cmd [a]][cmd b]`; hiện đúng ở 2 kiểu xem; `][` bị chặn |
| MGR-07 | Đạt | 2 lời gọi đồng thời ra EC103 và EC104 |
| MAIL-01 | Đạt | Thêm, sửa, xoá nhóm và người nhận; dấu chưa lưu; hỏi xác nhận khi tải lại |
| MAIL-02 | Đạt | Email sai, tên trống, tên trùng đều bị từ chối, dữ liệu đã lưu không đổi |
| MAIL-03 | Đạt | Cả 3 lịch: bật 1 trigger, tắt 0. Bật lại (thử với lịch 日報) vẫn 1 |
| DASH-11 | Đạt | Bỏ tick CBT thì tab mất, tick lại thì hiện |
| DASH-12 | Đạt | Tắt cả hai nhóm: hiện hướng dẫn thay cho biểu đồ |
| RMA-01 | Đạt | 訪客 ẩn cả 3 mục, Editor thấy đủ |
| RMA-02 | Đạt | 2 S/N ra 2 dòng; mọi trường có trên form ghi đúng cột |
| RMA-03 | Đạt | Thẻ tổng theo Location; lọc Location và S/N; Finish thì rời danh sách. Trường hợp Status Close: chỉ unit test |
| RMA-04 | Đạt | Mặc định 30 ngày; 7 bộ lọc trả đúng số dòng |
| RMA-05 | Đạt | Form trùng dữ liệu; lưu chỉ đổi TAC Status và giờ sửa; quay lại đúng trang trước |
| RMA-06 | Đạt | Tiêu đề ở dòng 1 và dòng 2, đọc 2 sheet; lần 1 thêm 2, lần 2 cập nhật 2, bỏ qua 1 dòng thiếu S/N |
| RMA-07 | Đạt | Phiếu RMA không có trong tìm kiếm và danh sách chưa đóng |

## Lỗi

1. **Một ảnh hướng dẫn không hiện.** File bản chép có trong Drive của chủ, chia sẻ công khai, trang xem trả 200, nhưng `lh3.googleusercontent.com` và `/thumbnail` vẫn 404 sau khoảng 20 phút. Ảnh gốc `1pa8uzQH85LH6jJPo6jS5fSyPKK2NC3cl` vẫn tải được (PNG 137 KB). Nguyên nhân chưa rõ, có thể Drive chưa tạo ảnh xem trước. Đề xuất: chép lại ảnh này, đặt tên có đuôi file, kiểm link rồi sửa trong sheet `Repair Guide`.
2. **Bấm gợi ý 💡 không mở được bài có `&`, `<`, `>` trong tiêu đề** (NEW-08). Gặp ngay với dữ liệu seed: mã N01-0027, bài "Hardware Error handling manual from R&D". Nguyên nhân: `renderRepairGuide` tìm trên chữ đã escape (`R&amp;D`) còn từ khoá là chữ thô (`R&D`). Đề xuất: trong `page-guide.html` so khớp trên `htmlToText(...)` của các trường. Đoạn mã này lấy nguyên từ bản gốc.

## Trạng thái để lại

- MAIL_GROUPS về DCN và CBT, không người nhận. Chỉ còn trigger chụp WIP.
- Đã xoá mã thử và bài thử: Test 328 dòng, Defect 102, Guide 31 (gồm tiêu đề).
- `Master Report` còn 4 dòng của F2: F2RMA-1, F2RMA-2, 000F2X1, F2X2.
- Tôi đã sửa nhầm dòng RMA thử của F3 (S/N `F3-R<img…>`) rồi trả lại TAC Status và CRM Remark; người sửa cuối của dòng đó nay là ed@test.local.
- File Drive đã tạo, cần xoá: `1NwWKAzKfZLbF-nubGAHI52l77UnRghDM`, `1hJ7bUZiSuxcy84TqpGStFXMB-rhT-n1q`, `1UJKiL1aBYtjCoSaFJ6HA0nbLdDo3SksG`.

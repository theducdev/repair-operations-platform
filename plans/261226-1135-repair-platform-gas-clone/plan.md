# Kế hoạch: Clone 維修作業整合平台 (Repair Operations Integration Platform)

**Tạo lúc**: 2026-12-26T11:35:00+07:00 (cập nhật gần nhất: nhãn tiếng Anh + tooltip tiếng Việt)
**Loại**: Sản phẩm thật (dùng nội bộ, giữ nguyên tên và logo)

## Mục tiêu
Dựng một bản Google Apps Script + Google Sheets chạy độc lập, nghiệp vụ giống bản gốc ở toàn bộ 14 trang có trong mã nguồn. Bố cục và mã frontend giữ nguyên bản gốc; nhãn trên giao diện đổi sang tiếng Anh kèm tooltip tiếng Việt, câu dài và bài hướng dẫn ghi song ngữ. Backend viết lại theo contract đã khảo sát.

## Phạm vi
**Trong scope**:
- Trang Editor thấy: Dashboard, 維修指南 (kèm form thêm bài), 新增維修單, 待結案清單, 搜尋引擎, Error Code, 進階統計與分析, 歷史修正站.
- Trang Superuser: Error Code 維護, 通知名單與排程 (danh sách mail, 3 lịch chạy, 維修日報, 新增 Code 通知).
- RMA / Master Report: nhập phiếu, nạp Excel, MR 待結案清單, MR Search, sửa phiếu MR; thêm 4 nút menu vì bản gốc không có nút mở.
- Đăng nhập Email + 通行密碼, 4 vai trò: 訪客, 檢視者, 編輯者, Superuser.
- Ngôn ngữ: menu, nút, nhãn, bộ lọc, cột bảng, thẻ Dashboard ghi tiếng Anh, tiếng Việt nằm trong tooltip. Tiêu đề trang, thông báo, đoạn hướng dẫn, thư, tiêu đề cột Excel ghi `English (Tiếng Việt)`.
- Danh mục chép từ bản gốc rồi dịch: Menu (173 dòng), 327 Test code, 101 Defect code, 30 bài hướng dẫn.
- 7 ảnh của 維修指南 chép sang Drive của bạn lúc setup.
- Bảng phiếu để trống, kèm công cụ nạp file Excel xuất từ bản gốc.
- Deploy, nghiệm thu trên bản đã deploy, tài liệu quản trị.

**Ngoài scope**:
- Chép 10.781 phiếu thật, chép file đính kèm của phiếu.
- Tính năng mới, đổi bố cục.

## Ràng buộc
- Công nghệ: Apps Script V8, Google Sheets, Drive, MailApp; frontend gốc (HTML/CSS/JS thuần, Google Charts, SheetJS).
- Múi giờ script: `Asia/Ho_Chi_Minh`. Không có deadline.
- Không ghi bất cứ gì lên bản gốc; mọi đối chiếu chỉ dùng API đọc.
- Deploy cần tài khoản Google của bạn (`clasp login` phải do bạn chạy).

## Quy ước đọc plan
Tên trang và nhãn trong các phase vẫn ghi theo bản gốc (chữ Hán) để dễ đối chiếu; trên bản clone chúng hiển thị theo bảng thuật ngữ ở phase 4.

## Hiện trạng
`gas/` có bản nháp viết trước khi lập plan, chưa chạy, chưa test. Lần rà nghiệp vụ ([báo cáo](reports/business-fidelity-review.md)) tìm ra 3 chỗ nháp và plan cũ làm khác bản gốc; đã sửa trong phase 2. Đã triển khai và deploy ngày 26/12, xem [kết quả nghiệm thu](reports/acceptance-results.md).

## Các phase

| # | Tên | Status | Khối lượng | File |
|---|-----|--------|-----------|------|
| 1 | Nền móng: cấu trúc, frontend gốc, seed | ✅ Xong | S | [phase-01](phase-01-foundation-frontend-seed.md) |
| 2 | Backend các trang Editor | ✅ Xong | L | [phase-02](phase-02-backend-editor-pages.md) |
| 3 | Backend Superuser, mail, RMA | ✅ Xong | L | [phase-03](phase-03-backend-superuser-mail-rma.md) |
| 4 | Ngôn ngữ giao diện và danh mục | ✅ Xong | L | [phase-04](phase-04-bilingual-english-vietnamese-ui.md) |
| 5 | Unit test và đối chiếu bản gốc | ✅ Xong | M | [phase-05](phase-05-tests-and-parity.md) |
| 6 | Deploy, nghiệm thu, bàn giao | 🔄 Chờ lượt qua đêm và bạn xác nhận | M | [phase-06](phase-06-deploy-acceptance-handover.md) |

Khối lượng là cỡ tương đối (S/M/L), không phải số giờ đo được.

## Tiêu chí nghiệm thu
[acceptance-criteria.md](acceptance-criteria.md): 155 tiêu chí trong 19 nhóm (150 bắt buộc, 5 nên có), mỗi tiêu chí ghi cách kiểm. Bàn giao khi 100% tiêu chí mức B đạt và có bằng chứng.

## Phụ thuộc
- Phase 2 và 3 phụ thuộc Phase 1; Phase 3 dùng lớp đọc/ghi và kiểm quyền của Phase 2.
- Phase 4 phụ thuộc Phase 2 và 3 (dịch cả chuỗi server); Phase 5 phụ thuộc Phase 4; Phase 6 phụ thuộc Phase 5.
- Phase 6 cần bạn đăng nhập `clasp` và cấp quyền lần đầu. Các phase khác không chờ bạn.

## Risks
- **Không đọc được backend gốc**: hành vi ghi là suy luận từ frontend và từ 10.781 phiếu đọc được. Điểm suy luận ghi rõ ở phase 2 và 3.
- **Phần Superuser và RMA không đối chiếu được**: tài khoản được cấp là Editor, sheet Master Report gốc rỗng. Chỉ kiểm được bằng unit test và nghiệm thu tay.
- **Bản dịch danh mục không có người duyệt**: nội dung kỹ thuật (mô tả mã lỗi, bài hướng dẫn) do tôi dịch, bạn đã chọn không duyệt. Chỗ sai nghĩa có thể lọt; script chỉ bảo đảm lệnh, log, mã linh kiện còn nguyên. Bản tiếng Trung gốc được giữ trong repo để tra lại.
- **Giao diện giống về mã, không giống từng điểm ảnh**: 84,8% số dòng frontend giữ nguyên từng ký tự, phần còn lại chỉ đổi chữ, CSS giữ 177 / 178 dòng. Nhãn tiếng Anh rộng 103% đến 115% so với bản gốc ở 4 khu vực đã đo; menu rộng hơn nữa do thêm 3 mục RMA. Cam kết là không vỡ bố cục (chi tiết ở phase 4).
- **Tooltip không hiện trên màn hình cảm ứng**: người dùng máy tính bảng chỉ thấy nhãn tiếng Anh; thông báo lỗi vẫn có tiếng Việt.
- **Gửi mail thật**: khi thử chỉ gửi về hộp thư của bạn; danh sách người nhận để trống cho tới khi bạn tự điền.
- **Công khai như bản gốc**: ai có link đều đọc được phiếu, và file đính kèm mở được bằng link mà không cần đăng nhập. Giữ nguyên vì yêu cầu "y hệt"; ghi vào tài liệu quản trị.
- **通行密碼 lưu dạng chữ thường trong sheet, gửi kèm mỗi lần ghi**: do contract của frontend gốc. Chỉ quản trị viên được mở sheet, dùng mật khẩu dài.
- **Hàm quản trị bị gọi ẩn danh**: bản gốc để lộ hàm chụp WIP và gửi mail cho client. Bản clone chặn.

## Đã chốt (26/12)
- Múi giờ HCM. Sửa lỗi JS phân trang 待結案清單. Thêm 4 nút menu RMA.
- Giờ gửi mail 08:00 và 22:00 (suy luận, không có Superuser gốc để xem). Không có Excel Master Report mẫu: ánh xạ cột theo nhãn form.
- Nhãn ngắn ghi tiếng Anh, tiếng Việt trong tooltip; câu dài ghi song ngữ. Không làm nút chuyển EN / VI. Bảng thuật ngữ ở phase 4 đã duyệt.
- Dịch cả danh mục và 30 bài hướng dẫn, không cần bạn duyệt bản dịch.
- 7 ảnh 維修指南 chép sang Drive của bạn.
- Escape chữ khi vẽ bảng (sai khác có chủ đích so với mã gốc).

## Câu hỏi còn mở
Không còn câu nào chặn việc triển khai. Hai mặc định tôi tự chọn khi dịch, nói nếu bạn muốn khác:
1. 7 tên người phụ trách trong Menu đang viết bằng chữ Hán (ví dụ 阮必全): giữ nguyên, vì là tên riêng và tôi không đoán cách viết khác. Quản trị viên đổi được trong sheet `Menu`.
2. Bài hướng dẫn dịch theo từng dòng dạng `English (Tiếng Việt)`; dòng là lệnh hoặc log thì giữ nguyên. Cột 中文描述 của mã lỗi chỉ ghi tiếng Việt, vì cột bên cạnh đã là tiếng Anh.

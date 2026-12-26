# Phase 01: Nền móng: cấu trúc, frontend gốc, seed

## Mục tiêu
Frontend ghép lại trùng với mã gốc, dữ liệu seed đủ số lượng, và kết quả khảo sát được lưu vào repo (hiện chỉ nằm trong thư mục tạm).

## Phụ thuộc
- Không.

## Files sẽ tạo/sửa
- `README.md` (tạo mới): mục đích, cấu trúc thư mục, cách chạy test.
- `docs/api-contract.md` (tạo mới): contract từng hàm server, lấy từ phase 2 và 3.
- `reference/original-frontend.html` (tạo mới): bản frontend gốc 2.799 dòng, dùng để diff.
- `scripts/check-frontend-matches-original.js` (tạo mới): ghép `Index.html` + các file include rồi so với bản gốc.
- `gas/Index.html` và 11 file include (đã có trong nháp, rà lại).
- `gas/Seed*.gs` (đã có trong nháp, rà lại).
- `gas/appsscript.json` (sửa): múi giờ `Asia/Ho_Chi_Minh`.
- `local/` (xoá: thư mục rỗng không dùng).

## Implementation steps
1. Chép `user.html` từ thư mục tạm vào `reference/original-frontend.html`. Nếu thư mục tạm đã mất thì tải lại từ URL công khai và giải mã như lúc khảo sát.
2. Viết `scripts/check-frontend-matches-original.js`: thay từng `<?!= include('X'); ?>` bằng nội dung file X, so từng dòng với bản gốc, in ra mọi dòng khác.
3. Chạy script. Ở phase này khác biệt được phép chỉ có mục 1 trong danh sách dưới.
4. Đối chiếu seed với dữ liệu đã lấy: Menu 173 dòng dữ liệu + 1 dòng tiêu đề, 327 Test code, 101 Defect code, 30 bài hướng dẫn.
5. Xác minh bằng tài liệu Apps Script xem tên file có được chứa dấu `-` không. Nếu được, đổi tên file sang kebab-case theo quy ước dự án và cập nhật các lệnh `include`. Nếu không, giữ PascalCase và ghi lý do vào README.
6. Viết `README.md` và khung `docs/api-contract.md`.

## Danh sách sai khác có chủ đích so với frontend gốc
Danh sách máy đọc được: `scripts/frontend-intentional-changes.js`.

1. `btnSubmitBtnPrev` / `btnSubmitBtnNext` đổi thành `btnPendingPrev` / `btnPendingNext` (đã chốt sửa).
2. Escape chữ và link khi vẽ ô bảng, thẻ tổng, link tệp (phase 2).
3. 4 nút menu RMA: `nav-rma`, `nav-mrpending`, `nav-mrsearch`, `nav-edit-rma`, kèm 2 dòng JS chỉ hiện chúng với Editor (phase 3).
4. Chữ Hán trên giao diện đổi sang tiếng Anh hoặc song ngữ theo quy tắc ở phase 4.
5. Thêm một file script tooltip và một dòng `include` cho nó (phase 4).
6. Font dòng tiêu đề và dòng phụ đề tiếng Việt ở đầu trang (phase 4).
7. Tiêu đề cột của 2 file Excel xuất đổi sang song ngữ (phase 4).
8. Khi gửi phiếu, nút bị khoá là nút trong vùng `.button-area`. Mã gốc lấy nút đầu tiên của trang, nên ở trang RMA khoá nhầm nút nạp Excel và có thể gửi trùng phiếu (phát hiện lúc triển khai).
9. Form sửa giữ giá trị đã bị gỡ khỏi Menu (`keepStoredOptions`).
10. Nạp Excel RMA: đổi ngày về `yyyy/m/d`, giữ đủ chữ số của S/N dài.
11. Tìm hướng dẫn được cả tiêu đề có ký tự `&`, `<`, `>`.

Ngoài các mục này không được có sai khác nào.

## Todo list
- [ ] Lưu frontend gốc vào `reference/`
- [ ] Script so khớp frontend
- [ ] Kiểm số lượng seed
- [ ] Chốt quy ước tên file
- [ ] README và khung api-contract

## Definition of Done
- [ ] `node scripts/check-frontend-matches-original.js` qua mọi phép kiểm; mọi dòng khác bản gốc thuộc danh sách trên.
- [ ] Số dòng seed đúng: 173 / 327 / 101 / 30.
- [ ] `docs/api-contract.md` liệt kê đủ 24 hàm client gọi.

## Risks
- Các file trang gốc dài hơn 200 dòng: cố ý không tách thêm để còn diff được với bản gốc.
- Bài hướng dẫn seed mang email người viết của bản gốc: giữ vì bạn chọn chép danh mục; ghi chú trong README.

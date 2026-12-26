# Phase 06: Deploy, nghiệm thu, bàn giao

## Mục tiêu
Bản clone chạy trên tài khoản Google của bạn, đã qua toàn bộ [tiêu chí nghiệm thu](acceptance-criteria.md) trên URL thật, có tài liệu để quản trị viên tự vận hành.

## Phụ thuộc
- Phase 5.
- Bạn: chọn tài khoản Google sở hữu script và sheet, chạy `clasp login`, bấm cấp quyền lần đầu.

## Files sẽ tạo/sửa
- `gas/.clasp.json` (tạo mới, do `clasp create` sinh ra).
- `.gitignore` (tạo mới): loại `.clasprc.json` và file tạm.
- `scripts/generate-load-test-tickets.js` (tạo mới): sinh 11.000 phiếu giả cho nhóm tiêu chí PERF.
- `reports/acceptance-results.md` (tạo mới): kết quả và bằng chứng cho từng mã tiêu chí.
- `docs/deployment-guide.md` (tạo mới): deploy lần đầu, cập nhật bản mới.
- `docs/admin-guide.md` (tạo mới): tài khoản và vai trò ở sheet `Permission`, sửa danh mục, danh sách mail và lịch chạy, nạp Excel, những gì đang công khai theo link, giới hạn đã biết.
- `README.md` (sửa): link tới các tài liệu trên.

## Implementation steps
1. Cài `@google/clasp` (máy chưa có). Bạn bật Apps Script API trong cài đặt tài khoản và chạy `! clasp login`.
2. `clasp create` kiểu standalone, `clasp push`.
3. Bạn chạy `setupSystem` một lần trong trình soạn thảo Apps Script và cấp quyền (Sheets, Drive, gửi mail, trigger). Hàm tạo spreadsheet, nạp seed, chép 7 ảnh hướng dẫn, tạo tài khoản Superuser đầu tiên và in mật khẩu ra log.
4. Deploy web app: chạy bằng quyền chủ sở hữu, truy cập "Anyone" (giống bản gốc).
5. Chạy tiêu chí mức `D` theo thứ tự:
   - ngày 1: AUTH, SEED, NEW, EDIT, WIP, SRCH, DICT, GUIDE, STAT, DASH (trừ DASH-08), MGR, RMA, IMP, DATA, SEC, LANG;
   - cuối ngày 1: bật 3 lịch với người nhận là hộp thư của bạn, tạo 1 mã thử để có "mã mới";
   - ngày 2: DASH-08, MAIL-07, MAIL-08, các tiêu chí MAIL còn lại;
   - sau cùng: PERF (nạp 11.000 phiếu giả, đo, rồi xoá), HAND.
6. Thử mail chỉ gửi về hộp thư của tài khoản đang đăng nhập. Không điền người nhận thật trong lúc thử.
7. Ghi kết quả từng mã vào `reports/acceptance-results.md`: đạt hay không, bằng chứng, và với tiêu chí không đạt thì nguyên nhân.
8. Tiêu chí mức B không đạt: sửa, chạy lại tiêu chí đó và mọi tiêu chí cùng nhóm.
9. Viết tài liệu, dọn dữ liệu thử, tắt 2 lịch gửi mail, dọn file tạm.

## Todo list
- [ ] Cài clasp, bạn đăng nhập
- [ ] Tạo project, push
- [ ] Bạn chạy `setupSystem`
- [ ] Deploy web app
- [ ] Nghiệm thu ngày 1
- [ ] Nghiệm thu ngày 2 (lịch chạy qua đêm)
- [ ] Đo hiệu năng với 11.000 phiếu giả
- [ ] Ghi `reports/acceptance-results.md`
- [ ] Tài liệu deploy và quản trị
- [ ] Dọn dữ liệu thử

## Definition of Done
- [ ] 100% tiêu chí mức B trong [acceptance-criteria.md](acceptance-criteria.md) đạt, mỗi mã có bằng chứng.
- [ ] Mọi tiêu chí mức N không đạt được liệt kê kèm nguyên nhân và bạn đã xem.
- [ ] Bạn xác nhận nhận bàn giao.

## Risks
- Lần cấp quyền đầu Google hiện cảnh báo "ứng dụng chưa xác minh": bình thường với script cá nhân; hướng dẫn trong tài liệu deploy.
- Tài khoản Google thường có hạn mức Drive, mail và Apps Script thấp hơn Workspace: ghi vào tài liệu quản trị.
- SRCH-06 và WIP-08 phụ thuộc thư viện SheetJS tải từ CDN như bản gốc: mạng nội bộ chặn CDN thì nút xuất không chạy; kiểm trên mạng nơi sẽ dùng thật.
- Mã thử tạo cho nhóm MGR và MAIL chiếm số thứ tự: xoá dòng trong sheet sau khi thử để số tiếp theo vẫn là `EC102` (HAND-04).
- Nhóm PERF dùng phiếu giả trên chính bản sẽ bàn giao: phải xoá sạch trước HAND-04. Ngưỡng 1,5 lần ở PERF-02 là mức tôi đề xuất, chưa có số đo; bạn đổi được.

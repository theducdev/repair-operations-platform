# API giữa trang và server

Trang gọi server bằng `google.script.run.<hàm>(...)`. Lỗi (`throw`) hiện màu đỏ trên trang. `auth` là `{userEmail, userPin}`, gửi kèm mọi lần ghi.

Cột **Nguồn**: `đo` là đã đối chiếu với dữ liệu trả về của bản gốc; `trang` là chỉ suy ra từ mã giao diện.

## Đọc, không cần đăng nhập

| Hàm | Trả về | Nguồn |
|---|---|---|
| `getUserRole(email, pin)` | `{roleName, isSuperuser, isEditor, email}`. Không email: Guest. Sai mật khẩu: Viewer | đo |
| `getDropdownData()` | Sheet `Menu`, 13 cột, dòng 0 là tiêu đề | đo |
| `getErrorCodes()` | `{test, defect}`, xem dưới | đo |
| `getRepairGuideData()` | Dòng 0 là tiêu đề; mỗi bài `[loại, tiêu đề, HTML, ghi chú, mã, người tạo, thời điểm, ""]` | đo |
| `getGuideHintMap()` | `{mã test: [tiêu đề bài]}`, chỉ bài Troubleshooting | đo |
| `getPendingRecordsByCM(cm)` | Dòng 0 là tiêu đề, sau đó là phiếu chưa đóng | đo |
| `searchRecords(q, type, start, end, cm, project, status, repairType)` | Phiếu, không có tiêu đề | đo |
| `getAdvancedStatistics({oem, projectName, startDate, endDate})` | 5 nhóm `{tên: số}` | đo |
| `getWipDashboardData()` | `{today, days, warnLines, highWip, historyRows, historyLastDate, factories}` | đo |
| `getMRDropdownData()` | `{models, locs, statuses}` | đo (bản gốc rỗng) |
| `getMRPendingRecords({loc, sn})` | Dòng 0 là tiêu đề, sau đó là phiếu MR chưa xong | trang |
| `searchMRRecords({loc, reqStart, reqEnd, tacStatus, sn, ufiCase, model, partNo})` | Phiếu MR, không có tiêu đề | trang |

## Ghi, cần Editor

| Hàm | Trả về | Nguồn |
|---|---|---|
| `saveRepairData(form, "new" hoặc "rma")` | Chuỗi thông báo | trang |
| `updateRepairData(form, dòng, sheet)` | Chuỗi thông báo. Chỉ nhận sheet `Repair Data` | trang |
| `updateRmaData(form, dòng)` | Chuỗi thông báo | trang |
| `importMappedExcelData(rows, email, pin)` | Chuỗi, thành công thì có `✅` | trang |
| `saveRepairGuide({category, title, content, errorCodes, images, ...auth})` | `{ok, message}` | trang |

## Cần Superuser

| Hàm | Trả về | Nguồn |
|---|---|---|
| `saveDefectCode({desc, cn, remark, ...auth})` | `{ok, message, code?, duplicate?}` | trang |
| `saveTestCode({letter, flowMode, flowNo, flowName, desc, cn, note, cmds, keywords, force, ...auth})` | `{ok, message, code?, duplicate?, needConfirm?}`. `needConfirm`: trang hỏi lại rồi gọi với `force: true` | trang |
| `getMailSettings(auth)`, `saveMailSettings({groups, ...auth})` | `{ok, message, groups, knownFactories, status}` | trang |
| `setScheduleEnabled({kind, enabled, ...auth})` | `{ok, message, status}`. `kind`: `snapshot`, `daily`, `code` | trang |
| `sendDailyReportTest({factory, ...auth})`, `sendCodeDigestTest(auth)` | `{ok, message}` | trang |

## Chỉ chủ script hoặc trigger thật

`setupSystem`, `importRepairExport`, `recordDailyRepairSnapshot`, `sendDailyReportEmails`, `sendErrorCodeDigest`. Gọi từ trang bởi người khác thì bị từ chối.

## Dòng phiếu sửa chữa, 26 phần tử

0 OEM, 1 Project, 2 Build, 3 SKU, 4 SN, 5 Station, 6 Failure date, 7 Test code, 8 Failure log, 9 Action, 10 Root cause, 11 Responsibility, 12 Status, 13 Finished date, 14 Operator, 15 Category, 16 Location, 17 Remark, 18 Defect code, 19 Repair day, 20 thời điểm sửa cuối, 21 email người sửa, 22 link tệp nối bằng `,\n`, 23 `Machine Repair` hoặc `Board Repair`, 24 số dòng trong sheet, 25 `Repair Data`.

Ngày dạng `yyyy/M/d`, thời điểm dạng `yyyy/MM/dd HH:mm:ss`. Phiếu MR có 69 phần tử theo `MASTER_FIELDS` trong `gas/config.gs`, phần tử cuối là số dòng.

## Mã lỗi

- `test`: `[mã, chữ cái, số quy trình, tên quy trình, mô tả, giải thích, CMD, nhãn, tiếng Việt, từ khoá]`; CMD và từ khoá nối bằng xuống dòng. Nhãn: `【F16-0008】Quy trình-mô tả`.
- `defect`: `[mã, mô tả, tiếng Việt, ghi chú, nhãn]`.

## Quy tắc tính

- Khoảng ngày lọc theo **Failure date**, tính cả hai đầu.
- Status lọc khớp chính xác, phân biệt hoa thường. Riêng việc xét "đã đóng" thì không phân biệt.
- Tìm chuỗi con, không phân biệt hoa thường. Chỉ mã lỗi nhận nhiều giá trị cách nhau dấu phẩy.
- Thống kê gồm mọi trạng thái; ô trống thành `Unknown`; hiệu suất dùng Repair day **đã lưu**: `<3 days`, `3~5 days`, `over 5 days`.
- Repair day tính lúc lưu: phiếu mở lấy hôm nay, phiếu đóng lấy ngày xong, trừ ngày lỗi; âm thì 0.
- Dashboard: số hoàn thành theo Finished date; ngày không có bản chụp trả `null`; hôm nay tính trực tiếp; phiếu không ghi loại tính là máy.
- Mã lỗi phải thuộc danh mục **chỉ khi tạo mới**. Phiếu cũ mang mã dạng cũ vẫn sửa được.
- Không chặn trùng SN, không chặn ngày xong trước ngày lỗi.

## Đối chiếu với bản gốc

`node scripts/parity-check-in-page.js <file.js>` tạo một hàm để chạy trong trang bản gốc. Hàm chỉ gọi API đọc, so logic trong `gas/record-logic.gs` với kết quả của bản gốc và chỉ trả về số phép so khớp hoặc lệch.

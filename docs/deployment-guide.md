# Cài đặt và cập nhật

Dùng [clasp](https://github.com/google/clasp) 3. Mọi lệnh chạy ở thư mục gốc của dự án.

## Chọn tài khoản trước

Script chạy bằng quyền của tài khoản cài đặt: spreadsheet, file đính kèm và thư gửi đi đều thuộc tài khoản đó. Nên dùng một tài khoản chung của bộ phận. Tài khoản Google thường chỉ gửi được 100 người nhận mỗi ngày; Google Workspace là 1.500.

## Cài đặt lần đầu

1. Bật **Google Apps Script API** tại <https://script.google.com/home/usersettings>.
2. Cài clasp và đăng nhập:
   ```
   npm install -g @google/clasp
   clasp login
   ```
3. Tạo project và đưa mã lên:
   ```
   clasp create-script --type standalone --title "Repair Operations Integration Platform" --rootDir gas
   clasp push -f
   ```
   Sau `create-script`, mở `gas/appsscript.json` kiểm lại: phải còn `"timeZone": "Asia/Ho_Chi_Minh"` và mục `"webapp"`. Nếu lệnh đã ghi đè file này thì khôi phục nội dung cũ rồi `clasp push -f` lại.
4. Mở project (`clasp open-script`), chọn file `setup.gs`, chọn hàm `setupSystem`, bấm **Run**.
   - Google hiện cảnh báo **"Google hasn't verified this app"**. Đây là điều bình thường với script tự viết. Bấm **Advanced**, rồi **Go to … (unsafe)**, và cấp quyền Sheets, Drive, gửi mail, trigger, truy cập mạng.
   - Xem **Execution log**: có link spreadsheet, email và mật khẩu Superuser đầu tiên. Mật khẩu chỉ in một lần.
   - Hàm này chỉ chạy được một lần. Chạy lần hai sẽ báo đã cài đặt.
   - Nếu log có dòng `Image not copied`, ảnh đó của bài hướng dẫn vẫn trỏ về Drive của bản gốc.
5. Tạo web app:
   ```
   clasp create-deployment --description "v1"
   clasp list-deployments
   ```
   Địa chỉ dùng thật là `https://script.google.com/macros/s/<deploymentId>/exec`. Lưu lại `deploymentId`. Bản `@HEAD` chỉ dành cho chủ script, không đưa cho người dùng.
6. Mở địa chỉ trong cửa sổ ẩn danh để chắc chắn người khác vào được. Nếu trang đòi đăng nhập Google: vào **Deploy > Manage deployments**, đặt **Execute as: Me** và **Who has access: Anyone**. Workspace có thể chặn lựa chọn này theo chính sách của công ty.
7. Đổi mật khẩu Superuser trong sheet `Permission`.

Sau khi cài đặt, lịch chụp WIP lúc 01:00 đã bật. Hai lịch gửi thư đang tắt.

## Cập nhật bản mới, giữ nguyên địa chỉ

```
clasp push -f
clasp update-deployment <deploymentId> --description "v2"
```

Dùng `update-deployment` với `deploymentId` cũ. `create-deployment` sẽ tạo địa chỉ khác. Chỉ `push` thì người dùng chưa thấy thay đổi, nhưng các lịch chạy dùng mã mới ngay.

Nếu bản mới cần thêm quyền, chủ script phải mở trình soạn thảo, chạy một hàm bất kỳ và cấp quyền lại; nếu không trang sẽ báo lỗi.

## Quay lại bản cũ

`clasp list-versions` để xem số phiên bản, rồi `clasp update-deployment <deploymentId> --versionNumber <số>`.

## Gỡ bỏ

`clasp delete-deployment <deploymentId>`, xoá các trigger trong mục **Triggers** của trình soạn thảo, rồi xoá spreadsheet và hai thư mục `Repair Platform - …` trên Drive nếu không cần dữ liệu.

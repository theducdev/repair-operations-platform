# Repair Operations Integration Platform (Nền tảng tích hợp nghiệp vụ sửa chữa)

Bản clone của web app 維修作業整合平台, chạy trên Google Apps Script và lưu dữ liệu trong Google Sheets. Frontend dùng lại mã của bản gốc, chữ đổi sang tiếng Anh kèm tooltip tiếng Việt. Backend viết lại theo contract khảo sát được.

## Thư mục

| Thư mục | Nội dung |
|---|---|
| `gas/` | Toàn bộ mã đưa lên Apps Script: `.gs` là server, `.html` là giao diện, `seed-*.gs` là danh mục ban đầu |
| `reference/original-frontend.html` | Trang gốc, dùng để dựng và so sánh. Không sửa |
| `scripts/` | Dựng frontend và seed, các phép kiểm tĩnh, đối chiếu với bản gốc |
| `scripts/catalog-translations/` | Bản dịch danh mục |
| `tests/` | Unit test và trình giả lập Google cho Node |
| `docs/` | Tài liệu |
| `plans/` | Kế hoạch, tiêu chí nghiệm thu, báo cáo |

## Tài liệu

- [Cài đặt và cập nhật](docs/deployment-guide.md)
- [Quản trị hằng ngày](docs/admin-guide.md), gồm sai khác so với bản gốc và những gì đang công khai
- [API giữa trang và server](docs/api-contract.md)
- [Bảng thuật ngữ](docs/glossary-en-vi.md)

## Kiểm tra

Cần Node.js 22 trở lên. Không cần cài thư viện.

```
node --test "tests/*.test.js"
node scripts/check-frontend-matches-original.js
node scripts/check-server-functions-exist.js
node scripts/check-translation-keeps-technical-tokens.js
```

## Sửa mã

- **Không sửa tay `gas/*.html`**, trừ `script-tooltips.html`. Các file này sinh ra từ trang gốc. Sửa chữ ở `scripts/frontend-translation-map.txt`, sửa logic ở `scripts/frontend-intentional-changes.js`, rồi chạy `node scripts/assemble-frontend.js`.
- `gas/seed-*.gs` sinh ra bằng `node scripts/generate-seed-files.js`. Seed chỉ dùng một lần lúc cài đặt; hệ thống đã chạy thì sửa danh mục trong Google Sheets.
- Hàm server có tên kết thúc bằng `_` thì trình duyệt không gọi được. Hàm không có `_` là công khai với mọi người mở trang, nên hàm nào ghi dữ liệu hoặc dành cho quản trị phải tự kiểm quyền.
- Tên file dùng kebab-case. Các file trang dài hơn 200 dòng vì giữ đúng cách chia của bản gốc để còn so sánh được.

## Dữ liệu mang theo từ bản gốc

Seed có 173 dòng danh mục Menu, 327 Test code, 101 Defect code và 30 bài hướng dẫn, trong đó có tên người phụ trách và email người viết bài. Không có phiếu sửa chữa nào trong repo.

# Cập Nhật Giao Diện & Quản Lý Tài Khoản (Bản v5)

## Các thay đổi chính:
1. **Bỏ 4 ô thẻ thống kê ở đầu** (Tổng hoạt động, Chờ phê duyệt, Đã phê duyệt, Yêu cầu sửa) giúp giao diện tinh gọn, tập trung vào công tác quản trị.
2. **Cột 'Phân quyền' trong danh sách tài khoản:**
   - Đã bỏ ô chọn dropdown trực tiếp.
   - Hiển thị dạng thẻ huy hiệu (Badge) gọn gàng, rõ ràng (Quản trị viên, Người duyệt hoạt động, Người đăng hoạt động).
3. **Bổ sung các nút thao tác cho từng tài khoản:**
   - **Nút "Sửa":** Mở hộp thoại (Modal) cho phép Admin chỉnh sửa Họ tên, Chi đoàn và Phân quyền vai trò của tài khoản.
   - **Nút "Reset MK":** Đặt lại mật khẩu về mặc định **123456** chỉ với một cú nhấp (kèm xác nhận).
   - **Nút "Xóa":** Xóa tài khoản vĩnh viễn khỏi hệ thống (có xác nhận cảnh báo, bảo vệ an toàn không cho tự xóa tài khoản đang đăng nhập).
   - **Nút "Khóa / Mở":** Khóa hoặc mở lại quyền truy cập của tài khoản.

## Cách cập nhật lên Render:
1. Giải nén file zip này và copy đè vào thư mục repository GitHub bạn đang liên kết với Render.
2. Commit và Push lên GitHub:
   ```bash
   git add .
   git commit -m "Cap nhat quan ly tai khoan va bo thong ke"
   git push origin main
   ```
3. Render sẽ tự động build và cập nhật phiên bản mới nhất ngay lập tức.

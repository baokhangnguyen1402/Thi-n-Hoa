# THIÊN HOA — Guild Chronicle

Ứng dụng quản lý bang hội online, hỗ trợ nhiều tài khoản và đồng bộ dữ liệu qua Supabase.

## Chức năng hiện có
- Đăng nhập bằng email/mật khẩu (Supabase Auth).
- Hồ sơ thành viên: tên nhân vật, môn phái, cấp bậc, trạng thái, ghi chú.
- Điểm danh bang chiến theo ngày/sự kiện.
- Theo dõi số buổi tham gia và chuyên cần.
- Thông báo nội bộ.
- Dashboard thống kê hoạt động.
- Phân quyền: `owner`, `admin`, `war_manager`, `dungeon_manager`, `builder`, `member`.
- Realtime cập nhật bảng thành viên, điểm danh và thông báo.

## Chạy thử
1. Cài Node.js 20+.
2. Giải nén project, mở terminal tại thư mục.
3. Chạy `npm install`.
4. Sao chép `.env.example` thành `.env`, điền URL và anon key của Supabase.
5. Chạy `npm run dev`.

## Đưa lên online
1. Tạo project tại https://supabase.com.
2. Vào SQL Editor, chạy toàn bộ `supabase/schema.sql`.
3. Trong Authentication > Providers, bật Email.
4. Tạo tài khoản đầu tiên trong Authentication > Users.
5. Sao chép Project URL và anon/public key vào biến môi trường.
6. Đẩy thư mục này lên GitHub, import repository vào https://vercel.com.
7. Trong Vercel > Project Settings > Environment Variables, thêm:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
8. Deploy. Đặt URL website trong Supabase Auth > URL Configuration (Site URL và Redirect URLs).

## Thiết lập người quản trị đầu tiên
Sau khi tạo tài khoản đầu tiên và đăng nhập một lần, chạy SQL sau trong Supabase SQL Editor, thay email:
```sql
update public.profiles
set role = 'owner', display_name = 'Đại Đương Gia Ái Hoa'
where id = (select id from auth.users where email = 'EMAIL_CUA_BAN');
```
Tiếp tục gán vai trò cho các quản lý khác tại mục Phân quyền trong ứng dụng.

## Lưu ý bảo mật
- Không đưa `service_role` key vào frontend. Chỉ dùng anon/public key.
- RLS được bật ở tất cả bảng. Quyền cập nhật/xóa được kiểm soát ở database.
- Tạo tài khoản cho từng người; không dùng chung mật khẩu.
- Đây là bản nền sẵn sàng triển khai. Chủ bang cần cấu hình Supabase/Vercel và kiểm thử phân quyền trước khi dùng dữ liệu thật.


## Chức năng bổ sung trong bản cập nhật
- Chuyên cần theo tháng: quy đổi 6/6 trận thành 1 lượt Gacha thẻ tháng và Mini Game; 4–5/6 trận được Mini Game; 0–3/6 chưa đủ điều kiện.
- Có mặt và đi trễ được tính là đã tham gia.
- Kho chiến thuật Bang Chiến: tạo và lưu mục tiêu, đội hình, di chuyển, ghi chú; dữ liệu đồng bộ qua Supabase Realtime.
- Sau khi cập nhật, chạy lại toàn bộ `supabase/schema.sql` trong SQL Editor của project Supabase mới hoặc chạy riêng phần tạo bảng `war_strategies` nếu project đã có dữ liệu.

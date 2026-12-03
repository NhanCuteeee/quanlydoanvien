const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

let accounts = [
  { id: 1, name: 'Nguyễn Hoàng Nhân', username: 'admin', unit: 'Ban Chấp Hành', role: 'Ủy viên Ban chấp hành', permission: 'Quản trị viên', subCommittee: 'Ban Tuyên giáo' },
  { id: 2, name: 'Trần Trí Nguyên', username: 'tuyengiao', unit: 'Ban Thường Vụ', role: 'Ủy viên Ban Thường vụ', permission: 'Người đăng', subCommittee: '' },
  { id: 3, name: 'Nguyễn Thị Trúc Ly', username: 'vanphong', unit: 'Chi đoàn Viên Chức', role: 'Ủy viên Ban chấp hành', permission: 'Đoàn viên', subCommittee: 'Văn phòng Đoàn' },
  { id: 4, name: 'Nguyễn Văn An', username: 'doanvien', unit: 'Chi Đoàn CNT26A1', role: 'Ủy viên', permission: 'Đoàn viên', subCommittee: '' }
];

app.get('/api/accounts', (req, res) => res.json(accounts));

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

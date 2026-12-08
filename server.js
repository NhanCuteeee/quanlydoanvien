const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

let accounts = [
  {
    id: 1,
    name: 'Nguyễn Hoàng Nhân',
    username: 'admin',
    unit: 'Ban Chấp Hành',
    role: 'Ủy viên Ban chấp hành',
    permission: 'Quản trị viên',
    subCommittee: 'Ban Tuyên giáo',
  },
  {
    id: 2,
    name: 'Trần Trí Nguyên',
    username: 'tuyengiao',
    unit: 'Ban Thường Vụ',
    role: 'Ủy viên Ban Thường vụ',
    permission: 'Người đăng',
    subCommittee: '',
  },
  {
    id: 3,
    name: 'Nguyễn Thị Trúc Ly',
    username: 'vanphong',
    unit: 'Chi đoàn Viên Chức',
    role: 'Ủy viên Ban chấp hành',
    permission: 'Đoàn viên',
    subCommittee: 'Văn phòng Đoàn',
  },
  {
    id: 4,
    name: 'Nguyễn Văn An',
    username: 'doanvien',
    unit: 'Chi Đoàn CNT26A1',
    role: 'Ủy viên',
    permission: 'Đoàn viên',
    subCommittee: '',
  },
];

let units = [
  { id: 1, name: 'Ban Chấp Hành', code: 'BCH', note: 'Điều hành chung' },
  { id: 2, name: 'Ban Thường Vụ', code: 'BTV', note: 'Thường trực đoàn' },
  { id: 3, name: 'Chi đoàn Viên Chức', code: 'CDVC', note: 'Khối viên chức' },
  { id: 4, name: 'Chi Đoàn CNT26A1', code: 'CNT26A1', note: 'Chi đoàn sinh viên' },
];

let positions = [
  { id: 1, name: 'Bí thư', level: 'Cấp cao', note: 'Đứng đầu đơn vị' },
  { id: 2, name: 'Phó Bí thư', level: 'Cấp cao', note: 'Phó đơn vị' },
  { id: 3, name: 'Ủy viên Ban chấp hành', level: 'Ban chấp hành', note: 'Thành viên BCH' },
  { id: 4, name: 'Ủy viên', level: 'Chi đoàn', note: 'Ủy viên chi đoàn' },
];

let subCommittees = [
  { id: 1, name: 'Ban Tuyên giáo', head: 'Trần Trí Nguyên', note: 'Truyền thông & tư tưởng' },
  { id: 2, name: 'Văn phòng Đoàn', head: 'Nguyễn Thị Trúc Ly', note: 'Hành chính & lưu trữ' },
  { id: 3, name: 'Ban Phong trào', head: 'Nguyễn Hoàng Nhân', note: 'Hoạt động & tình nguyện' },
];

let activities = [
  {
    id: 1,
    title: 'Ra quân Ngày Chủ nhật xanh',
    category: 'Hoạt động thường kỳ',
    date: '2026-12-06',
    status: 'Đã mở đăng ký',
  },
  {
    id: 2,
    title: 'Hội trại Thanh niên năm học 2026 - 2027',
    category: 'Hoạt động năm học',
    date: '2026-12-20',
    status: 'Sắp mở',
  },
];

app.get('/api/accounts', (req, res) => res.json(accounts));

app.post('/api/accounts', (req, res) => {
  const { name, username, unit, role, permission, subCommittee } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: 'Thiếu họ tên đoàn viên' });
  }
  const newAcc = {
    id: Date.now(),
    name: name.trim(),
    username: (username || 'doanvien').trim().replace(/^@/, ''),
    unit: unit || '',
    role: role || '',
    permission: permission || 'Đoàn viên',
    subCommittee: subCommittee || '',
  };
  accounts.push(newAcc);
  return res.status(201).json(newAcc);
});
app.patch('/api/activities/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = activities.findIndex((a) => a.id === id);
  if (idx === -1) return res.status(404).json({ message: 'Không tìm thấy hoạt động' });
  activities[idx] = { ...activities[idx], ...req.body };
  return res.json(activities[idx]);
});
app.delete('/api/accounts/:id', (req, res) => {
  const id = Number(req.params.id);
  const target = accounts.find((a) => a.id === id);
  if (!target) return res.status(404).json({ message: 'Không tìm thấy tài khoản' });
  if (target.username === 'admin') {
    return res.status(400).json({ message: 'Không thể xóa tài khoản quản trị mặc định' });
  }
  accounts = accounts.filter((a) => a.id !== id);
  return res.json({ success: true });
});

app.get('/api/units', (req, res) => res.json(units));

app.post('/api/units', (req, res) => {
  const { name, code, note } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ message: 'Thiếu tên đơn vị' });
  const item = {
    id: Date.now(),
    name: name.trim(),
    code: (code || 'DV').trim(),
    note: (note || '').trim(),
  };
  units.push(item);
  return res.status(201).json(item);
});

app.delete('/api/units/:id', (req, res) => {
  units = units.filter((u) => u.id !== Number(req.params.id));
  return res.json({ success: true });
});

app.get('/api/positions', (req, res) => res.json(positions));

app.post('/api/positions', (req, res) => {
  const { name, level, note } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ message: 'Thiếu tên chức vụ' });
  const item = {
    id: Date.now(),
    name: name.trim(),
    level: (level || 'Chi đoàn').trim(),
    note: (note || '').trim(),
  };
  positions.push(item);
  return res.status(201).json(item);
});

app.delete('/api/positions/:id', (req, res) => {
  positions = positions.filter((p) => p.id !== Number(req.params.id));
  return res.json({ success: true });
});

app.get('/api/sub-committees', (req, res) => res.json(subCommittees));

app.post('/api/sub-committees', (req, res) => {
  const { name, head, note } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: 'Thiếu tên ban chuyên môn' });
  }
  const item = {
    id: Date.now(),
    name: name.trim(),
    head: (head || '').trim(),
    note: (note || '').trim(),
  };
  subCommittees.push(item);
  return res.status(201).json(item);
});

app.delete('/api/sub-committees/:id', (req, res) => {
  subCommittees = subCommittees.filter((s) => s.id !== Number(req.params.id));
  return res.json({ success: true });
});

app.get('/api/activities', (req, res) => res.json(activities));

app.post('/api/activities', (req, res) => {
  const { title, category, date, status } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ message: 'Thiếu tên hoạt động' });
  }
  const item = {
    id: Date.now(),
    title: title.trim(),
    category: category || 'Hoạt động thường kỳ',
    date: date || '',
    status: status || 'Đã mở đăng ký',
  };
  activities.unshift(item);
  return res.status(201).json(item);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
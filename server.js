const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const ExcelJS = require('exceljs');
const { createClient } = require('@libsql/client');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.SESSION_SECRET || 'doan-vien-render-turso-secret-2026';

const TURSO_DATABASE_URL = String(process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_AUTH_TOKEN = String(process.env.TURSO_AUTH_TOKEN || '').trim();

if (!TURSO_DATABASE_URL) {
  console.warn('[CẢNH BÁO] Thiếu biến môi trường TURSO_DATABASE_URL.');
}

const db = createClient({
  url: TURSO_DATABASE_URL || 'file:local.db',
  authToken: TURSO_AUTH_TOKEN || undefined
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

function createToken(user) {
  const payload = Buffer.from(JSON.stringify({
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    branch: user.branch,
    position: user.position || '',
    specialty: user.specialty || '',
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64url');
  if (sig !== expectedSig) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : (req.query?.token || null);
  const user = verifyToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }
  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này.' });
    }
    next();
  };
}

async function initDatabase() {
  if (!TURSO_DATABASE_URL) {
    console.warn('[TURSO] Bỏ qua khởi tạo CSDL do chưa có TURSO_DATABASE_URL.');
    return;
  }

  await db.execute({
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        fullName TEXT NOT NULL,
        role TEXT NOT NULL,
        branch TEXT NOT NULL,
        position TEXT DEFAULT 'Đoàn viên',
        active INTEGER DEFAULT 1,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `,
    args: []
  });

  try {
    await db.execute({ sql: "ALTER TABLE users ADD COLUMN position TEXT DEFAULT 'Đoàn viên'", args: [] });
  } catch (e) {}
  try {
    await db.execute({ sql: "ALTER TABLE users ADD COLUMN specialty TEXT DEFAULT ''", args: [] });
  } catch (e) {}

  await db.execute({
    sql: `
      CREATE TABLE IF NOT EXISTS units (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
      )
    `,
    args: []
  });

  await db.execute({
    sql: `
      CREATE TABLE IF NOT EXISTS positions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
      )
    `,
    args: []
  });

  await db.execute({
    sql: `
      CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        branch TEXT NOT NULL,
        date TEXT NOT NULL,
        regStartDate TEXT DEFAULT '',
        regEndDate TEXT DEFAULT '',
        location TEXT NOT NULL,
        participants INTEGER DEFAULT 20,
        points INTEGER DEFAULT 5,
        budget TEXT DEFAULT '0đ',
        description TEXT,
        creatorUsername TEXT NOT NULL,
        creatorName TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        approverName TEXT,
        approverNote TEXT,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `,
    args: []
  });

  try {
    await db.execute({ sql: "ALTER TABLE activities ADD COLUMN regStartDate TEXT DEFAULT ''", args: [] });
  } catch (e) {}
  try {
    await db.execute({ sql: "ALTER TABLE activities ADD COLUMN regEndDate TEXT DEFAULT ''", args: [] });
  } catch (e) {}
  for (const colDef of [
    "ALTER TABLE activities ADD COLUMN actType TEXT DEFAULT 'regular'",
    "ALTER TABLE activities ADD COLUMN topic TEXT DEFAULT ''",
    "ALTER TABLE activities ADD COLUMN assignedCommittee TEXT DEFAULT ''",
    "ALTER TABLE activities ADD COLUMN completionDate TEXT DEFAULT ''",
    "ALTER TABLE activities ADD COLUMN isCompleted INTEGER DEFAULT 0",
    "ALTER TABLE activities ADD COLUMN completedBy TEXT DEFAULT ''"
  ]) {
    try { await db.execute({ sql: colDef, args: [] }); } catch (e) {}
  }

  await db.execute({
    sql: `
      CREATE TABLE IF NOT EXISTS activity_registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        activityId INTEGER NOT NULL,
        username TEXT NOT NULL,
        fullName TEXT NOT NULL,
        branch TEXT DEFAULT '',
        attended INTEGER DEFAULT 0,
        attendedBy TEXT DEFAULT '',
        attendedAt TEXT DEFAULT '',
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(activityId, username)
      )
    `,
    args: []
  });

  await db.execute({
    sql: `
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        message TEXT NOT NULL,
        activityId INTEGER,
        targetRole TEXT DEFAULT 'all',
        targetUsername TEXT DEFAULT '',
        isRead INTEGER DEFAULT 0,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `,
    args: []
  });

  const existingUsers = await db.execute({ sql: 'SELECT COUNT(*) AS cnt FROM users', args: [] });
  if (Number(existingUsers.rows?.[0]?.cnt || 0) === 0) {
    const defaultUsers = [
      ['admin', hashPassword('123456'), 'Nguyễn Minh Tuấn', 'admin', 'Ban Chấp Hành', 'Bí thư Đoàn', 1],
      ['duyetbai', hashPassword('123456'), 'Trần Thu Hà', 'approver', 'Ban Thường Vụ', 'Phó Bí thư', 1],
      ['dangbai1', hashPassword('123456'), 'Lê Hoàng Nam', 'poster', 'Chi Đoàn Khối 1', 'Ủy viên BCH', 1],
      ['dangbai2', hashPassword('123456'), 'Phạm Thị Lan', 'poster', 'Chi Đoàn Khối 2', 'Đoàn viên', 1]
    ];
    for (const u of defaultUsers) {
      await db.execute({
        sql: 'INSERT OR IGNORE INTO users (username, password, fullName, role, branch, position, active) VALUES (?, ?, ?, ?, ?, ?, ?)',
        args: u
      });
    }
  }

  const existingUnits = await db.execute({ sql: 'SELECT COUNT(*) AS cnt FROM units', args: [] });
  if (Number(existingUnits.rows?.[0]?.cnt || 0) === 0) {
    const defaultUnits = ['Ban Chấp Hành', 'Ban Thường Vụ', 'Chi đoàn Viên Chức', 'Chi Đoàn Khối 1', 'Chi Đoàn Khối 2'];
    for (const name of defaultUnits) {
      await db.execute({ sql: 'INSERT OR IGNORE INTO units (name) VALUES (?)', args: [name] });
    }
  }

  const existingPos = await db.execute({ sql: 'SELECT COUNT(*) AS cnt FROM positions', args: [] });
  if (Number(existingPos.rows?.[0]?.cnt || 0) === 0) {
    const defaultPos = [
      'Bí thư Đoàn Trường',
      'Phó Bí thư Đoàn trường',
      'Ủy viên Ban chấp hành',
      'Ủy viên Ban Thường vụ',
      'Bí thư Chi đoàn',
      'Phó Bí thư Chi Đoàn',
      'Ủy viên',
      'Đoàn viên'
    ];
    for (const name of defaultPos) {
      await db.execute({ sql: 'INSERT OR IGNORE INTO positions (name) VALUES (?)', args: [name] });
    }
  }

  console.log('[TURSO] Kết nối và khởi tạo bảng thành công.');
}

// Đăng nhập
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' });
    }
    const result = await db.execute({
      sql: 'SELECT id, username, fullName, role, branch, position, specialty, active FROM users WHERE username = ? AND password = ?',
      args: [String(username).trim(), hashPassword(password)]
    });
    const user = result.rows?.[0];
    if (!user) return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu.' });
    if (!Number(user.active)) return res.status(403).json({ error: 'Tài khoản này đang bị khóa.' });
    const token = createToken(user);
    res.json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Lỗi đăng nhập hệ thống.' });
  }
});

// Lấy thông tin tài khoản hiện tại
app.get('/api/me', authMiddleware, async (req, res) => {
  try {
    const result = await db.execute({
      sql: 'SELECT id, username, fullName, role, branch, position, specialty, active, createdAt FROM users WHERE id = ?',
      args: [req.user.id]
    });
    const user = result.rows?.[0];
    if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi truy vấn tài khoản.' });
  }
});

// Danh sách đơn vị cho mọi tài khoản đã đăng nhập (dùng cho dropdown đăng ký hoạt động)
app.get('/api/units', authMiddleware, async (req, res) => {
  try {
    const uRes = await db.execute({ sql: 'SELECT id, name FROM units ORDER BY id ASC', args: [] });
    res.json(uRes.rows || []);
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải danh sách đơn vị.' });
  }
});

// Thông báo hệ thống
app.get('/api/notifications', authMiddleware, async (req, res) => {
  try {
    const role = req.user.role;
    const username = req.user.username;
    const result = await db.execute({
      sql: `SELECT * FROM notifications
            WHERE targetRole = 'all'
               OR targetRole = ?
               OR (targetRole = 'approver_admin' AND ? IN ('admin', 'approver'))
               OR targetUsername = ?
            ORDER BY id DESC
            LIMIT 30`,
      args: [role, role, username]
    });
    res.json(result.rows || []);
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải thông báo.' });
  }
});

app.patch('/api/notifications/read-all', authMiddleware, async (req, res) => {
  try {
    const role = req.user.role;
    const username = req.user.username;
    await db.execute({
      sql: `UPDATE notifications SET isRead = 1
            WHERE targetRole = 'all'
               OR targetRole = ?
               OR (targetRole = 'approver_admin' AND ? IN ('admin', 'approver'))
               OR targetUsername = ?`,
      args: [role, role, username]
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật thông báo.' });
  }
});

// [ADMIN] Danh mục
app.get('/api/catalog', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const uRes = await db.execute({ sql: 'SELECT id, name FROM units ORDER BY id ASC', args: [] });
    const pRes = await db.execute({ sql: 'SELECT id, name FROM positions ORDER BY id ASC', args: [] });
    res.json({
      units: uRes.rows || [],
      positions: pRes.rows || []
    });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải danh mục Đơn vị và Chức vụ.' });
  }
});

app.post('/api/units', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Vui lòng nhập tên đơn vị.' });
    const ins = await db.execute({ sql: 'INSERT INTO units (name) VALUES (?)', args: [name] });
    res.status(201).json({ id: Number(ins.lastInsertRowid), name });
  } catch (err) {
    if (String(err?.message || '').includes('UNIQUE')) {
      return res.status(409).json({ error: 'Đơn vị này đã tồn tại.' });
    }
    res.status(500).json({ error: 'Không thể thêm đơn vị.' });
  }
});

app.delete('/api/units/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.execute({ sql: 'DELETE FROM units WHERE id = ?', args: [id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xóa đơn vị.' });
  }
});

app.post('/api/positions', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Vui lòng nhập tên chức vụ.' });
    const ins = await db.execute({ sql: 'INSERT INTO positions (name) VALUES (?)', args: [name] });
    res.status(201).json({ id: Number(ins.lastInsertRowid), name });
  } catch (err) {
    if (String(err?.message || '').includes('UNIQUE')) {
      return res.status(409).json({ error: 'Chức vụ này đã tồn tại.' });
    }
    res.status(500).json({ error: 'Không thể thêm chức vụ.' });
  }
});

app.delete('/api/positions/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.execute({ sql: 'DELETE FROM positions WHERE id = ?', args: [id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xóa chức vụ.' });
  }
});

// [ADMIN] Tài khoản
app.get('/api/users', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const result = await db.execute({
      sql: 'SELECT id, username, fullName, role, branch, position, specialty, active, createdAt FROM users ORDER BY id ASC',
      args: []
    });
    res.json(result.rows || []);
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải danh sách tài khoản.' });
  }
});

app.post('/api/users', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const { username, password, fullName, role, branch, position, specialty } = req.body || {};
    if (!username || !password || !fullName || !role) {
      return res.status(400).json({ error: 'Vui lòng nhập đủ tên đăng nhập, mật khẩu, họ tên và vai trò.' });
    }
    if (!['admin', 'approver', 'poster', 'member'].includes(role)) {
      return res.status(400).json({ error: 'Vai trò phân quyền không hợp lệ.' });
    }
    const cleanUsername = String(username).trim();
    const cleanName = String(fullName).trim();
    const cleanBranch = String(branch || 'Chi Đoàn Cơ Sở').trim();
    const cleanPosition = String(position || 'Đoàn viên').trim();
    const cleanSpecialty = String(specialty || '').trim();

    const ins = await db.execute({
      sql: 'INSERT INTO users (username, password, fullName, role, branch, position, specialty, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
      args: [cleanUsername, hashPassword(password), cleanName, role, cleanBranch, cleanPosition, cleanSpecialty]
    });

    res.status(201).json({
      id: Number(ins.lastInsertRowid),
      username: cleanUsername,
      fullName: cleanName,
      role,
      branch: cleanBranch,
      position: cleanPosition,
      specialty: cleanSpecialty,
      active: 1
    });
  } catch (err) {
    const msg = String(err?.message || '');
    if (msg.includes('UNIQUE') || msg.includes('constraint')) {
      return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại.' });
    }
    res.status(500).json({ error: 'Không thể tạo tài khoản.' });
  }
});

app.patch('/api/users/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { fullName, role, branch, position, specialty, active, password } = req.body || {};

    const found = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [userId] });
    const target = found.rows?.[0];
    if (!target) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });

    const nextFullName = fullName ? String(fullName).trim() : target.fullName;
    const nextRole = role && ['admin', 'approver', 'poster', 'member'].includes(role) ? role : target.role;
    const nextBranch = branch !== undefined ? String(branch).trim() : target.branch;
    const nextPosition = position !== undefined ? String(position).trim() : (target.position || 'Đoàn viên');
    const nextSpecialty = specialty !== undefined ? String(specialty).trim() : (target.specialty || '');
    const nextActive = active !== undefined ? (active ? 1 : 0) : Number(target.active);
    const nextPassword = password ? hashPassword(password) : target.password;

    if (userId === req.user.id && nextActive === 0) {
      return res.status(400).json({ error: 'Không thể tự khóa tài khoản đang đăng nhập.' });
    }

    await db.execute({
      sql: 'UPDATE users SET fullName = ?, role = ?, branch = ?, position = ?, specialty = ?, active = ?, password = ? WHERE id = ?',
      args: [nextFullName, nextRole, nextBranch, nextPosition, nextSpecialty, nextActive, nextPassword, userId]
    });

    res.json({
      id: userId,
      username: target.username,
      fullName: nextFullName,
      role: nextRole,
      branch: nextBranch,
      position: nextPosition,
      specialty: nextSpecialty,
      active: nextActive
    });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật tài khoản.' });
  }
});

app.post('/api/users/:id/reset-password', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const upd = await db.execute({
      sql: 'UPDATE users SET password = ? WHERE id = ?',
      args: [hashPassword('123456'), userId]
    });
    if (!upd.rowsAffected) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    res.json({ success: true, message: 'Đã đặt lại mật khẩu về 123456.' });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi đặt lại mật khẩu.' });
  }
});

app.delete('/api/users/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Không thể xóa tài khoản bạn đang đăng nhập.' });
    }
    const del = await db.execute({ sql: 'DELETE FROM users WHERE id = ?', args: [userId] });
    if (!del.rowsAffected) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    res.json({ success: true, id: userId });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xóa tài khoản.' });
  }
});

// ==========================================
// EXCELJS NATIVE GENERATION WITH AUTHENTIC DROPDOWNS
// ==========================================
async function buildUserWorkbook(isTemplate = false) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DoanThanhNien';

  // 1. Fetch current units & positions from Turso database
  const uRes = await db.execute({ sql: 'SELECT name FROM units ORDER BY id ASC', args: [] });
  const pRes = await db.execute({ sql: 'SELECT name FROM positions ORDER BY id ASC', args: [] });
  const unitsList = (uRes.rows || []).map(r => String(r.name).trim()).filter(Boolean);
  const posList = (pRes.rows || []).map(r => String(r.name).trim()).filter(Boolean);

  if (!unitsList.length) unitsList.push('Ban Chấp Hành', 'Ban Thường Vụ', 'Chi đoàn Viên Chức');
  if (!posList.length) posList.push('Bí thư Đoàn Trường', 'Phó Bí thư Đoàn trường', 'Đoàn viên');

  // Danh sách các phân quyền hiện có trên phần mềm
  const rolesList = [
    'Quản trị viên',
    'Người duyệt',
    'Người đăng',
    'Đoàn viên'
  ];

  const roleCodeToLabel = {
    admin: 'Quản trị viên',
    approver: 'Người duyệt',
    poster: 'Người đăng',
    member: 'Đoàn viên'
  };

  // Sheet 1: DanhSachTaiKhoan
  const wsUsers = wb.addWorksheet('DanhSachTaiKhoan', { views: [{ state: 'frozen', ySplit: 1 }] });
  // Sheet 2: DonVi
  const wsUnits = wb.addWorksheet('DonVi');
  // Sheet 3: ChucVu
  const wsPos = wb.addWorksheet('ChucVu');
  // Sheet 4: PhanQuyen
  const wsRoles = wb.addWorksheet('PhanQuyen');

  // Populate DonVi sheet
  wsUnits.columns = [
    { header: 'STT', key: 'stt', width: 10 },
    { header: 'Tên đơn vị', key: 'name', width: 32 }
  ];
  unitsList.forEach((u, i) => wsUnits.addRow({ stt: i + 1, name: u }));

  // Populate ChucVu sheet
  wsPos.columns = [
    { header: 'STT', key: 'stt', width: 10 },
    { header: 'Tên chức vụ', key: 'name', width: 30 }
  ];
  posList.forEach((p, i) => wsPos.addRow({ stt: i + 1, name: p }));

  // Populate PhanQuyen sheet
  wsRoles.columns = [
    { header: 'STT', key: 'stt', width: 10 },
    { header: 'Phân quyền', key: 'name', width: 24 }
  ];
  rolesList.forEach((r, i) => wsRoles.addRow({ stt: i + 1, name: r }));

  // Populate DanhSachTaiKhoan columns (có cột Phân quyền ở cột G)
  wsUsers.columns = [
    { header: 'STT', key: 'stt', width: 8 },
    { header: 'Họ và tên', key: 'fullName', width: 26 },
    { header: 'Tên đăng nhập', key: 'username', width: 20 },
    { header: 'Mật khẩu', key: 'password', width: 14 },
    { header: 'Đơn vị', key: 'branch', width: 28 },
    { header: 'Chức vụ', key: 'position', width: 26 },
    { header: 'Phân quyền', key: 'role', width: 20 }
  ];

  if (isTemplate) {
    wsUsers.addRow({
      stt: 1,
      fullName: 'Nguyễn Văn An',
      username: 'nguyenvanan',
      password: '123456',
      branch: unitsList[0] || 'Ban Chấp Hành',
      position: posList[0] || 'Bí thư Đoàn Trường',
      role: 'Người duyệt'
    });
    wsUsers.addRow({
      stt: 2,
      fullName: 'Trần Thị Bích',
      username: 'tranthibich',
      password: '123456',
      branch: unitsList[1] || unitsList[0] || 'Ban Thường Vụ',
      position: posList[1] || posList[0] || 'Phó Bí thư Đoàn trường',
      role: 'Đoàn viên'
    });
  } else {
    const usersRes = await db.execute({ sql: 'SELECT id, username, fullName, branch, position, role FROM users ORDER BY id ASC', args: [] });
    const uRows = usersRes.rows || [];
    uRows.forEach((u, idx) => {
      wsUsers.addRow({
        stt: idx + 1,
        fullName: u.fullName || '',
        username: u.username || '',
        password: '123456',
        branch: u.branch || '',
        position: u.position || 'Đoàn viên',
        role: roleCodeToLabel[u.role] || 'Đoàn viên'
      });
    });
  }

  // Styling Header and Cells
  const headerStyle = {
    font: { name: 'Times New Roman', size: 12, bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } },
    alignment: { vertical: 'middle', horizontal: 'center' }
  };
  const borderThin = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
  };

  [wsUsers, wsUnits, wsPos, wsRoles].forEach(ws => {
    ws.getRow(1).height = 26;
    ws.getRow(1).eachCell(cell => {
      cell.font = headerStyle.font;
      cell.fill = headerStyle.fill;
      cell.alignment = headerStyle.alignment;
      cell.border = borderThin;
    });
  });

  const uMaxRow = unitsList.length + 1;
  const pMaxRow = posList.length + 1;
  const rMaxRow = rolesList.length + 1;

  // Add Data Validation for Dropdowns onto columns E, F, G (rows 2 to 500)
  for (let r = 2; r <= 500; r++) {
    const row = wsUsers.getRow(r);
    row.height = 22;
    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      cell.font = { name: 'Times New Roman', size: 12 };
      cell.border = borderThin;
      cell.alignment = { vertical: 'middle', horizontal: (c === 1 || c === 4) ? 'center' : 'left' };
    }

    // Dropdown for Column E: DonVi (Khóa không cho nhập tay, chỉ được chọn dropdown)
    row.getCell('E').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`DonVi!$B$2:$B$${uMaxRow}`],
      showErrorMessage: true,
      errorStyle: 'stop',
      errorTitle: 'Không được nhập tay',
      error: 'Mục này chỉ được phép chọn từ danh sách xổ xuống, không được nhập tay.',
      showInputMessage: true,
      promptTitle: 'Chọn Đơn vị',
      prompt: 'Bấm vào mũi tên bên phải ô để chọn đơn vị.'
    };

    // Dropdown for Column F: ChucVu (Khóa không cho nhập tay, chỉ được chọn dropdown)
    row.getCell('F').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`ChucVu!$B$2:$B$${pMaxRow}`],
      showErrorMessage: true,
      errorStyle: 'stop',
      errorTitle: 'Không được nhập tay',
      error: 'Mục này chỉ được phép chọn từ danh sách xổ xuống, không được nhập tay.',
      showInputMessage: true,
      promptTitle: 'Chọn Chức vụ',
      prompt: 'Bấm vào mũi tên bên phải ô để chọn chức vụ.'
    };

    // Dropdown for Column G: PhanQuyen (Khóa không cho nhập tay, chỉ được chọn dropdown)
    row.getCell('G').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`PhanQuyen!$B$2:$B$${rMaxRow}`],
      showErrorMessage: true,
      errorStyle: 'stop',
      errorTitle: 'Không được nhập tay',
      error: 'Mục này chỉ được phép chọn từ danh sách xổ xuống, không được nhập tay.',
      showInputMessage: true,
      promptTitle: 'Chọn Phân quyền',
      prompt: 'Bấm vào mũi tên bên phải ô để chọn phân quyền.'
    };
  }

  // Khóa 3 sheet tham chiếu DonVi, ChucVu và PhanQuyen để người dùng chỉ được xem danh sách, không chỉnh sửa
  wsUnits.protect('doanthanhnien2026', { selectLockedCells: true, selectUnlockedCells: true });
  wsPos.protect('doanthanhnien2026', { selectLockedCells: true, selectUnlockedCells: true });
  wsRoles.protect('doanthanhnien2026', { selectLockedCells: true, selectUnlockedCells: true });

  return wb;
}

// Route: Tải file mẫu tài khoản (có sẵn Dropdown Đơn vị & Chức vụ)
app.get('/api/excel/template-users', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const wb = await buildUserWorkbook(true);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="file-mau-nhap-tai-khoan.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Lỗi xuất file mẫu:', err);
    res.status(500).json({ error: 'Lỗi tạo file mẫu Excel: ' + err.message });
  }
});

// Route: Xuất toàn bộ tài khoản ra file Excel (có sẵn Dropdown & các sheet)
app.get('/api/excel/export-users', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const wb = await buildUserWorkbook(false);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="danh-sach-tai-khoan.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Lỗi xuất danh sách tài khoản:', err);
    res.status(500).json({ error: 'Lỗi xuất file Excel: ' + err.message });
  }
});

// Route: Tải file mẫu đơn vị
app.get('/api/excel/template-units', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('DonViMau');
    ws.columns = [
      { header: 'STT', key: 'stt', width: 10 },
      { header: 'Tên đơn vị', key: 'name', width: 35 }
    ];
    ws.getRow(1).height = 24;
    ws.getRow(1).eachCell(cell => {
      cell.font = { name: 'Times New Roman', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    ws.addRow({ stt: 1, name: 'Chi đoàn Cơ sở 1' });
    ws.addRow({ stt: 2, name: 'Chi đoàn Cơ sở 2' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="file-mau-nhap-don-vi.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xuất file mẫu đơn vị: ' + err.message });
  }
});

// Route: Xuất danh sách đơn vị hiện có
app.get('/api/excel/export-units', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('DanhSachDonVi');
    ws.columns = [
      { header: 'STT', key: 'stt', width: 10 },
      { header: 'Tên đơn vị', key: 'name', width: 35 }
    ];
    ws.getRow(1).height = 24;
    ws.getRow(1).eachCell(cell => {
      cell.font = { name: 'Times New Roman', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    const uRes = await db.execute({ sql: 'SELECT name FROM units ORDER BY id ASC', args: [] });
    (uRes.rows || []).forEach((u, idx) => {
      ws.addRow({ stt: idx + 1, name: u.name });
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="danh-sach-don-vi.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xuất file đơn vị: ' + err.message });
  }
});

// Danh sách ban chuyên môn hiện có (không bắt buộc khi tạo tài khoản)
app.get('/api/committees', authMiddleware, async (req, res) => {
  try {
    const r = await db.execute({
      sql: "SELECT DISTINCT specialty FROM users WHERE specialty IS NOT NULL AND TRIM(specialty) != '' ORDER BY specialty ASC",
      args: []
    });
    const list = (r.rows || []).map(x => String(x.specialty).trim()).filter(Boolean);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải danh sách ban chuyên môn.' });
  }
});

// Hoạt động kèm thông tin đăng ký & điểm danh của người dùng hiện tại
app.get('/api/activities', authMiddleware, async (req, res) => {
  try {
    const result = await db.execute({ sql: 'SELECT * FROM activities ORDER BY id DESC', args: [] });
    const acts = result.rows || [];
    const regRes = await db.execute({ sql: 'SELECT * FROM activity_registrations ORDER BY id ASC', args: [] });
    const regs = regRes.rows || [];

    const regsByAct = {};
    for (const r of regs) {
      if (!regsByAct[r.activityId]) regsByAct[r.activityId] = [];
      regsByAct[r.activityId].push(r);
    }

    const enriched = acts.map(a => {
      const list = regsByAct[a.id] || [];
      const myReg = list.find(x => x.username === req.user.username) || null;
      return {
        ...a,
        actType: a.actType || 'regular',
        topic: a.topic || '',
        assignedCommittee: a.assignedCommittee || '',
        completionDate: a.completionDate || '',
        isCompleted: Number(a.isCompleted || 0),
        registeredCount: list.length,
        isRegistered: !!myReg,
        isAttended: myReg ? Boolean(Number(myReg.attended || 0)) : false,
        registrations: (req.user.role === 'admin' || req.user.creatorUsername === req.user.username || a.creatorUsername === req.user.username) ? list : []
      };
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải danh sách hoạt động.' });
  }
});

app.post('/api/activities', authMiddleware, requireRole('poster', 'admin'), async (req, res) => {
  try {
    const {
      title, branch, date, regStartDate, regEndDate, location, participants, points, description,
      actType, topic, assignedCommittee, completionDate
    } = req.body || {};
    const type = actType === 'school_year' ? 'school_year' : 'regular';
    const effectiveDate = type === 'school_year' ? String(completionDate || date || '').trim() : String(date || '').trim();
    if (!title || !effectiveDate || !location) {
      return res.status(400).json({ error: 'Vui lòng nhập tên hoạt động, thời gian và địa điểm.' });
    }
    if (type === 'school_year' && !String(assignedCommittee || '').trim()) {
      return res.status(400).json({ error: 'Hoạt động năm học bắt buộc phải chọn Ban phụ trách.' });
    }
    const finalBranch = branch && String(branch).trim() ? String(branch).trim() : req.user.branch;

    const ins = await db.execute({
      sql: `INSERT INTO activities (
        title, branch, date, regStartDate, regEndDate, location, participants, points, budget, description,
        creatorUsername, creatorName, status, actType, topic, assignedCommittee, completionDate, isCompleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, 'pending', ?, ?, ?, ?, 0)`,
      args: [
        String(title).trim(),
        finalBranch,
        effectiveDate,
        type === 'regular' ? String(regStartDate || '').trim() : '',
        type === 'regular' ? String(regEndDate || '').trim() : '',
        String(location).trim(),
        Number(participants) || 20,
        Number(points) || 5,
        String(description || '').trim(),
        req.user.username,
        req.user.fullName,
        type,
        String(topic || '').trim(),
        String(assignedCommittee || '').trim(),
        type === 'school_year' ? String(completionDate || effectiveDate).trim() : ''
      ]
    });

    const newActId = Number(ins.lastInsertRowid);
    // Tạo thông báo có hoạt động mới chờ duyệt
    try {
      await db.execute({
        sql: `INSERT INTO notifications (type, message, activityId, targetRole, targetUsername, isRead)
              VALUES ('new_activity', ?, ?, 'approver_admin', '', 0)`,
        args: [`Hoạt động mới chờ duyệt: "${String(title).trim()}" (${finalBranch} - ${req.user.fullName})`, newActId]
      });
    } catch (e) {}

    res.status(201).json({ id: newActId, status: 'pending' });
  } catch (err) {
    res.status(500).json({ error: 'Không thể lưu hoạt động.' });
  }
});

app.put('/api/activities/:id', authMiddleware, requireRole('poster', 'admin'), async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const found = await db.execute({ sql: 'SELECT * FROM activities WHERE id = ?', args: [actId] });
    const act = found.rows?.[0];
    if (!act) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });
    if (req.user.role !== 'admin' && act.creatorUsername !== req.user.username) {
      return res.status(403).json({ error: 'Bạn chỉ có thể chỉnh sửa hoạt động do chính mình đăng.' });
    }

    const {
      title, branch, date, regStartDate, regEndDate, location, participants, points, description,
      actType, topic, assignedCommittee, completionDate
    } = req.body || {};
    const nextType = actType === 'school_year' ? 'school_year' : (actType === 'regular' ? 'regular' : (act.actType || 'regular'));
    const nextComp = completionDate !== undefined ? String(completionDate).trim() : (act.completionDate || '');
    const nextDate = nextType === 'school_year'
      ? (nextComp || (date ? String(date).trim() : act.date))
      : (date ? String(date).trim() : act.date);

    await db.execute({
      sql: `UPDATE activities SET
        title = ?, branch = ?, date = ?, regStartDate = ?, regEndDate = ?, location = ?,
        participants = ?, points = ?, description = ?,
        actType = ?, topic = ?, assignedCommittee = ?, completionDate = ?,
        status = 'pending', approverNote = NULL
       WHERE id = ?`,
      args: [
        title ? String(title).trim() : act.title,
        branch ? String(branch).trim() : act.branch,
        nextDate,
        nextType === 'regular' ? (regStartDate !== undefined ? String(regStartDate).trim() : (act.regStartDate || '')) : '',
        nextType === 'regular' ? (regEndDate !== undefined ? String(regEndDate).trim() : (act.regEndDate || '')) : '',
        location ? String(location).trim() : act.location,
        participants !== undefined ? Number(participants) : act.participants,
        points !== undefined ? Number(points) : act.points,
        description !== undefined ? String(description).trim() : act.description,
        nextType,
        topic !== undefined ? String(topic).trim() : (act.topic || ''),
        assignedCommittee !== undefined ? String(assignedCommittee).trim() : (act.assignedCommittee || ''),
        nextType === 'school_year' ? nextComp : '',
        actId
      ]
    });

    res.json({ id: actId, status: 'pending' });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật hoạt động.' });
  }
});

app.patch('/api/activities/:id/review', authMiddleware, requireRole('approver', 'admin'), async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const { status, approverNote } = req.body || {};
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái duyệt không hợp lệ.' });
    }
    const found = await db.execute({ sql: 'SELECT title, branch, creatorUsername FROM activities WHERE id = ?', args: [actId] });
    const act = found.rows?.[0];
    const upd = await db.execute({
      sql: 'UPDATE activities SET status = ?, approverName = ?, approverNote = ? WHERE id = ?',
      args: [status, req.user.fullName, String(approverNote || '').trim(), actId]
    });
    if (!upd.rowsAffected) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });

    if (act) {
      try {
        if (status === 'approved') {
          await db.execute({
            sql: `INSERT INTO notifications (type, message, activityId, targetRole, targetUsername, isRead)
                  VALUES ('approved_activity', ?, ?, 'all', '', 0)`,
            args: [`Hoạt động đã được duyệt: "${act.title}" (${act.branch})`, actId]
          });
        } else if (status === 'rejected') {
          await db.execute({
            sql: `INSERT INTO notifications (type, message, activityId, targetRole, targetUsername, isRead)
                  VALUES ('rejected_activity', ?, ?, '', ?, 0)`,
            args: [`Hoạt động cần chỉnh sửa: "${act.title}"`, actId, act.creatorUsername || '']
          });
        }
      } catch (e) {}
    }

    res.json({ id: actId, status, approverName: req.user.fullName });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật trạng thái duyệt.' });
  }
});

// Đăng ký tham gia hoạt động thường kỳ
app.post('/api/activities/:id/register', authMiddleware, async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const found = await db.execute({ sql: 'SELECT * FROM activities WHERE id = ?', args: [actId] });
    const act = found.rows?.[0];
    if (!act) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });
    if (act.status !== 'approved') return res.status(400).json({ error: 'Hoạt động chưa được duyệt.' });

    const today = new Date().toISOString().slice(0, 10);
    if (act.regStartDate && today < act.regStartDate) {
      return res.status(400).json({ error: `Chưa đến thời gian đăng ký (mở từ ${act.regStartDate}).` });
    }
    if (act.regEndDate && today > act.regEndDate) {
      return res.status(400).json({ error: `Đã hết hạn đăng ký (hạn cuối ${act.regEndDate}).` });
    }

    await db.execute({
      sql: `INSERT OR IGNORE INTO activity_registrations (activityId, username, fullName, branch, attended)
            VALUES (?, ?, ?, ?, 0)`,
      args: [actId, req.user.username, req.user.fullName, req.user.branch || '']
    });
    res.json({ success: true, registered: true });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi đăng ký hoạt động.' });
  }
});

// Tự điểm danh (chỉ người đã đăng ký)
app.post('/api/activities/:id/attend-self', authMiddleware, async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const found = await db.execute({ sql: 'SELECT * FROM activities WHERE id = ?', args: [actId] });
    const act = found.rows?.[0];
    if (!act) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });

    const today = new Date().toISOString().slice(0, 10);
    if (act.date && today < act.date) {
      return res.status(400).json({ error: `Chưa đến ngày bắt đầu hoạt động (${act.date}).` });
    }

    const regRes = await db.execute({
      sql: 'SELECT * FROM activity_registrations WHERE activityId = ? AND username = ?',
      args: [actId, req.user.username]
    });
    if (!regRes.rows?.length) {
      return res.status(403).json({ error: 'Bạn chưa đăng ký hoạt động này nên không thể điểm danh.' });
    }

    await db.execute({
      sql: `UPDATE activity_registrations SET attended = 1, attendedBy = ?, attendedAt = ?
            WHERE activityId = ? AND username = ?`,
      args: [req.user.fullName, new Date().toISOString().slice(0, 19).replace('T', ' '), actId, req.user.username]
    });
    res.json({ success: true, attended: true });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi điểm danh.' });
  }
});

// Điểm danh hộ cho người đã đăng ký (người đăng hoạt động hoặc admin)
app.post('/api/activities/:id/attend-proxy', authMiddleware, async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const { targetUsername, attended } = req.body || {};
    const found = await db.execute({ sql: 'SELECT * FROM activities WHERE id = ?', args: [actId] });
    const act = found.rows?.[0];
    if (!act) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });

    const canProxy = req.user.role === 'admin' || act.creatorUsername === req.user.username;
    if (!canProxy) {
      return res.status(403).json({ error: 'Chỉ người đăng hoạt động hoặc quản trị viên mới có quyền điểm danh hộ.' });
    }

    const today = new Date().toISOString().slice(0, 10);
    if (act.date && today < act.date) {
      return res.status(400).json({ error: `Chưa đến ngày bắt đầu hoạt động (${act.date}).` });
    }

    const attVal = attended === false || attended === 0 ? 0 : 1;
    await db.execute({
      sql: `UPDATE activity_registrations SET attended = ?, attendedBy = ?, attendedAt = ?
            WHERE activityId = ? AND username = ?`,
      args: [attVal, attVal ? req.user.fullName : '', attVal ? new Date().toISOString().slice(0, 19).replace('T', ' ') : '', actId, String(targetUsername || '').trim()]
    });
    res.json({ success: true, attended: Boolean(attVal) });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi điểm danh hộ.' });
  }
});

// Báo cáo hoàn thành hoạt động năm học (ban phụ trách hoặc admin)
app.patch('/api/activities/:id/complete', authMiddleware, async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const found = await db.execute({ sql: 'SELECT * FROM activities WHERE id = ?', args: [actId] });
    const act = found.rows?.[0];
    if (!act) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });

    const userSpec = String(req.user.specialty || '').trim();
    const actComm = String(act.assignedCommittee || '').trim();
    const canComplete = req.user.role === 'admin' || (actComm && userSpec && actComm === userSpec);
    if (!canComplete) {
      return res.status(403).json({ error: 'Chỉ tài khoản thuộc Ban phụ trách hoạt động này mới có thể báo cáo hoàn thành.' });
    }

    const nextDone = Number(act.isCompleted || 0) ? 0 : 1;
    await db.execute({
      sql: 'UPDATE activities SET isCompleted = ?, completedBy = ? WHERE id = ?',
      args: [nextDone, nextDone ? req.user.fullName : '', actId]
    });
    res.json({ success: true, isCompleted: Boolean(nextDone) });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật trạng thái hoàn thành.' });
  }
});

app.delete('/api/activities/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const del = await db.execute({ sql: 'DELETE FROM activities WHERE id = ?', args: [actId] });
    if (!del.rowsAffected) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });
    res.json({ deleted: true, id: actId });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xóa hoạt động.' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Hệ thống đang chạy trên cổng ${PORT}.`);
  initDatabase().catch((err) => {
    console.error('[LỖI KHỞI TẠO CSDL TURSO]:', err);
  });
});

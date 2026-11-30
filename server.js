const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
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
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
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

  // Safe migration if users table existed without position column
  try {
    await db.execute({ sql: "ALTER TABLE users ADD COLUMN position TEXT DEFAULT 'Đoàn viên'", args: [] });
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
    const defaultUnits = ['Ban Chấp Hành', 'Ban Thường Vụ', 'Chi Đoàn Khối 1', 'Chi Đoàn Khối 2'];
    for (const name of defaultUnits) {
      await db.execute({ sql: 'INSERT OR IGNORE INTO units (name) VALUES (?)', args: [name] });
    }
  }

  const existingPos = await db.execute({ sql: 'SELECT COUNT(*) AS cnt FROM positions', args: [] });
  if (Number(existingPos.rows?.[0]?.cnt || 0) === 0) {
    const defaultPos = ['Bí thư Đoàn', 'Phó Bí thư', 'Ủy viên BCH', 'Chi đoàn trưởng', 'Đoàn viên'];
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
      sql: 'SELECT id, username, fullName, role, branch, position, active FROM users WHERE username = ? AND password = ?',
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
      sql: 'SELECT id, username, fullName, role, branch, position, active, createdAt FROM users WHERE id = ?',
      args: [req.user.id]
    });
    const user = result.rows?.[0];
    if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi truy vấn tài khoản.' });
  }
});

// [ADMIN] Danh sách Đơn vị & Chức vụ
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

// [ADMIN] Thêm Đơn vị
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

// [ADMIN] Xóa Đơn vị
app.delete('/api/units/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.execute({ sql: 'DELETE FROM units WHERE id = ?', args: [id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xóa đơn vị.' });
  }
});

// [ADMIN] Thêm Chức vụ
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

// [ADMIN] Xóa Chức vụ
app.delete('/api/positions/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.execute({ sql: 'DELETE FROM positions WHERE id = ?', args: [id] });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi xóa chức vụ.' });
  }
});

// [ADMIN] Danh sách tài khoản
app.get('/api/users', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const result = await db.execute({
      sql: 'SELECT id, username, fullName, role, branch, position, active, createdAt FROM users ORDER BY id ASC',
      args: []
    });
    res.json(result.rows || []);
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải danh sách tài khoản.' });
  }
});

// [ADMIN] Tạo tài khoản mới & phân quyền + chức vụ + đơn vị
app.post('/api/users', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const { username, password, fullName, role, branch, position } = req.body || {};
    if (!username || !password || !fullName || !role) {
      return res.status(400).json({ error: 'Vui lòng nhập đủ tên đăng nhập, mật khẩu, họ tên và vai trò.' });
    }
    if (!['admin', 'approver', 'poster'].includes(role)) {
      return res.status(400).json({ error: 'Vai trò phân quyền không hợp lệ.' });
    }
    const cleanUsername = String(username).trim();
    const cleanName = String(fullName).trim();
    const cleanBranch = String(branch || 'Chi Đoàn Cơ Sở').trim();
    const cleanPosition = String(position || 'Đoàn viên').trim();

    const ins = await db.execute({
      sql: 'INSERT INTO users (username, password, fullName, role, branch, position, active) VALUES (?, ?, ?, ?, ?, ?, 1)',
      args: [cleanUsername, hashPassword(password), cleanName, role, cleanBranch, cleanPosition]
    });

    res.status(201).json({
      id: Number(ins.lastInsertRowid),
      username: cleanUsername,
      fullName: cleanName,
      role,
      branch: cleanBranch,
      position: cleanPosition,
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

// [ADMIN] Cập nhật / sửa tài khoản
app.patch('/api/users/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { fullName, role, branch, position, active, password } = req.body || {};

    const found = await db.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [userId] });
    const target = found.rows?.[0];
    if (!target) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });

    const nextFullName = fullName ? String(fullName).trim() : target.fullName;
    const nextRole = role && ['admin', 'approver', 'poster'].includes(role) ? role : target.role;
    const nextBranch = branch !== undefined ? String(branch).trim() : target.branch;
    const nextPosition = position !== undefined ? String(position).trim() : (target.position || 'Đoàn viên');
    const nextActive = active !== undefined ? (active ? 1 : 0) : Number(target.active);
    const nextPassword = password ? hashPassword(password) : target.password;

    if (userId === req.user.id && nextActive === 0) {
      return res.status(400).json({ error: 'Không thể tự khóa tài khoản đang đăng nhập.' });
    }

    await db.execute({
      sql: 'UPDATE users SET fullName = ?, role = ?, branch = ?, position = ?, active = ?, password = ? WHERE id = ?',
      args: [nextFullName, nextRole, nextBranch, nextPosition, nextActive, nextPassword, userId]
    });

    res.json({
      id: userId,
      username: target.username,
      fullName: nextFullName,
      role: nextRole,
      branch: nextBranch,
      position: nextPosition,
      active: nextActive
    });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật tài khoản.' });
  }
});

// [ADMIN] Reset mật khẩu về 123456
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

// [ADMIN] Xóa tài khoản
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

// Danh sách hoạt động
app.get('/api/activities', authMiddleware, async (req, res) => {
  try {
    const result = await db.execute({ sql: 'SELECT * FROM activities ORDER BY id DESC', args: [] });
    res.json(result.rows || []);
  } catch (err) {
    res.status(500).json({ error: 'Lỗi tải danh sách hoạt động.' });
  }
});

// [POSTER / ADMIN] Đăng hoạt động mới
app.post('/api/activities', authMiddleware, requireRole('poster', 'admin'), async (req, res) => {
  try {
    const { title, branch, date, location, participants, points, budget, description } = req.body || {};
    if (!title || !date || !location) {
      return res.status(400).json({ error: 'Vui lòng nhập tên hoạt động, ngày tổ chức và địa điểm.' });
    }
    const finalBranch = branch && String(branch).trim() ? String(branch).trim() : req.user.branch;

    const ins = await db.execute({
      sql: `INSERT INTO activities (
        title, branch, date, location, participants, points, budget, description,
        creatorUsername, creatorName, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      args: [
        String(title).trim(),
        finalBranch,
        String(date).trim(),
        String(location).trim(),
        Number(participants) || 20,
        Number(points) || 5,
        String(budget || '0đ').trim(),
        String(description || '').trim(),
        req.user.username,
        req.user.fullName
      ]
    });

    res.status(201).json({ id: Number(ins.lastInsertRowid), status: 'pending' });
  } catch (err) {
    res.status(500).json({ error: 'Không thể lưu hoạt động.' });
  }
});

// [POSTER / ADMIN] Sửa và nộp lại hoạt động
app.put('/api/activities/:id', authMiddleware, requireRole('poster', 'admin'), async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const found = await db.execute({ sql: 'SELECT * FROM activities WHERE id = ?', args: [actId] });
    const act = found.rows?.[0];
    if (!act) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });
    if (req.user.role !== 'admin' && act.creatorUsername !== req.user.username) {
      return res.status(403).json({ error: 'Bạn chỉ có thể chỉnh sửa hoạt động do chính mình đăng.' });
    }

    const { title, branch, date, location, participants, points, budget, description } = req.body || {};
    await db.execute({
      sql: `UPDATE activities SET
        title = ?, branch = ?, date = ?, location = ?,
        participants = ?, points = ?, budget = ?, description = ?,
        status = 'pending', approverNote = NULL
       WHERE id = ?`,
      args: [
        title ? String(title).trim() : act.title,
        branch ? String(branch).trim() : act.branch,
        date ? String(date).trim() : act.date,
        location ? String(location).trim() : act.location,
        participants !== undefined ? Number(participants) : act.participants,
        points !== undefined ? Number(points) : act.points,
        budget !== undefined ? String(budget).trim() : act.budget,
        description !== undefined ? String(description).trim() : act.description,
        actId
      ]
    });

    res.json({ id: actId, status: 'pending' });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật hoạt động.' });
  }
});

// [APPROVER / ADMIN] Duyệt hoặc từ chối hoạt động
app.patch('/api/activities/:id/review', authMiddleware, requireRole('approver', 'admin'), async (req, res) => {
  try {
    const actId = Number(req.params.id);
    const { status, approverNote } = req.body || {};
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái duyệt không hợp lệ.' });
    }
    const upd = await db.execute({
      sql: 'UPDATE activities SET status = ?, approverName = ?, approverNote = ? WHERE id = ?',
      args: [status, req.user.fullName, String(approverNote || '').trim(), actId]
    });
    if (!upd.rowsAffected) return res.status(404).json({ error: 'Không tìm thấy hoạt động.' });
    res.json({ id: actId, status, approverName: req.user.fullName });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi cập nhật trạng thái duyệt.' });
  }
});

// [ADMIN] Xóa hoạt động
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

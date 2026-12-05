import React, { useState } from 'react';
import {
  FaUserCog,
  FaCalendarAlt,
  FaPlus,
  FaFileExcel,
  FaFileExport,
  FaFileImport,
  FaChevronDown,
  FaChevronUp,
  FaTimes,
  FaTrash,
  FaEdit,
  FaKey,
} from 'react-icons/fa';

const INITIAL_ACCOUNTS = [
  {
    id: 1,
    name: 'Nguyễn Hoàng Nhân',
    username: '@admin',
    unit: 'Ban Chấp Hành',
    role: 'Ủy viên Ban chấp hành',
    permission: 'Quản trị viên',
  },
  {
    id: 2,
    name: 'Trần Trí Nguyên',
    username: '@tuyengiao',
    unit: 'Ban Thường Vụ',
    role: 'Ủy viên Ban Thường vụ',
    permission: 'Người đăng',
  },
  {
    id: 3,
    name: 'Nguyễn Thị Trúc Ly',
    username: '@vanphong',
    unit: 'Chi đoàn Viên Chức',
    role: 'Ủy viên Ban chấp hành',
    permission: 'Đoàn viên',
  },
  {
    id: 4,
    name: 'Nguyễn Văn An',
    username: '@doanvien',
    unit: 'Chi Đoàn CNT26A1',
    role: 'Ủy viên',
    permission: 'Đoàn viên',
  },
];

const INITIAL_MASTER_DATA = {
  units: [
    { id: 1, name: 'Ban Chấp Hành', code: 'BCH', note: 'Điều hành chung' },
    { id: 2, name: 'Ban Thường Vụ', code: 'BTV', note: 'Thường trực đoàn' },
    { id: 3, name: 'Chi đoàn Viên Chức', code: 'CDVC', note: 'Khối viên chức' },
    { id: 4, name: 'Chi Đoàn CNT26A1', code: 'CNT26A1', note: 'Chi đoàn sinh viên' },
  ],
  positions: [
    { id: 1, name: 'Bí thư', level: 'Cấp cao', note: 'Đứng đầu đơn vị' },
    { id: 2, name: 'Phó Bí thư', level: 'Cấp cao', note: 'Phó đơn vị' },
    { id: 3, name: 'Ủy viên Ban chấp hành', level: 'Ban chấp hành', note: 'Thành viên BCH' },
    { id: 4, name: 'Ủy viên', level: 'Chi đoàn', note: 'Ủy viên chi đoàn' },
  ],
  specializedBoards: [
    { id: 1, name: 'Ban Tuyên giáo', head: 'Trần Trí Nguyên', note: 'Truyền thông & tư tưởng' },
    { id: 2, name: 'Ban Văn phòng', head: 'Nguyễn Thị Trúc Ly', note: 'Hành chính & lưu trữ' },
    { id: 3, name: 'Ban Phong trào', head: 'Nguyễn Hoàng Nhân', note: 'Hoạt động & tình nguyện' },
  ],
};

const INITIAL_ACTIVITIES = [
  { id: 1, title: 'Ra quân Ngày Chủ nhật xanh', category: 'Hoạt động thường kỳ', date: '2026-12-06', status: 'Đã mở đăng ký' },
  { id: 2, title: 'Hội trại Thanh niên năm học 2026 - 2027', category: 'Hoạt động năm học', date: '2026-12-20', status: 'Sắp mở' },
];

export default function QuantriDoanVien() {
  const [openMenus, setOpenMenus] = useState({
    hoatDong: true,
    dangHoatDong: true,
    taiKhoan: true,
  });

  const [activeSection, setActiveSection] = useState('accounts');
  const [activitySubFilter, setActivitySubFilter] = useState('Tất cả');

  const [searchQuery, setSearchQuery] = useState('');
  const [accounts, setAccounts] = useState(INITIAL_ACCOUNTS);
  const [masterData, setMasterData] = useState(INITIAL_MASTER_DATA);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [masterModal, setMasterModal] = useState({
    open: false,
    type: null,
    name: '',
    extra: '',
    note: '',
  });

  const [newAccount, setNewAccount] = useState({
    name: '',
    username: '',
    unit: 'Ban Chấp Hành',
    role: 'Ủy viên Ban chấp hành',
    permission: 'Đoàn viên',
  });

  const [newActivity, setNewActivity] = useState({
    title: '',
    category: 'Hoạt động thường kỳ',
    date: '',
    status: 'Đã mở đăng ký',
  });

  const toggleMenu = (key) =>
    setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));

  const openAddMasterModal = (type) => {
    setActiveSection(type);
    setMasterModal({
      open: true,
      type,
      name: '',
      extra: '',
      note: '',
    });
  };

  const handleSaveMasterItem = (e) => {
    e.preventDefault();
    if (!masterModal.name.trim()) return;

    const newItem = {
      id: Date.now(),
      name: masterModal.name.trim(),
      note: masterModal.note.trim() || 'Đang cập nhật',
    };

    if (masterModal.type === 'units') {
      newItem.code = masterModal.extra.trim() || 'DV';
      setMasterData((prev) => ({ ...prev, units: [...prev.units, newItem] }));
    } else if (masterModal.type === 'positions') {
      newItem.level = masterModal.extra.trim() || 'Chi đoàn';
      setMasterData((prev) => ({ ...prev, positions: [...prev.positions, newItem] }));
    } else if (masterModal.type === 'boards') {
      newItem.head = masterModal.extra.trim() || 'Chưa phân công';
      setMasterData((prev) => ({
        ...prev,
        specializedBoards: [...prev.specializedBoards, newItem],
      }));
    }

    setMasterModal((prev) => ({ ...prev, open: false }));
  };

  const handleDeleteMasterItem = (type, id) => {
    if (type === 'units') {
      setMasterData((prev) => ({
        ...prev,
        units: prev.units.filter((item) => item.id !== id),
      }));
    } else if (type === 'positions') {
      setMasterData((prev) => ({
        ...prev,
        positions: prev.positions.filter((item) => item.id !== id),
      }));
    } else if (type === 'boards') {
      setMasterData((prev) => ({
        ...prev,
        specializedBoards: prev.specializedBoards.filter((item) => item.id !== id),
      }));
    }
  };

  const handleCreateAccount = (e) => {
    e.preventDefault();
    if (!newAccount.name.trim()) return;
    const formattedUsername = newAccount.username.trim().startsWith('@')
      ? newAccount.username.trim()
      : `@${newAccount.username.trim() || 'doanvien'}`;

    setAccounts((prev) => [
      ...prev,
      {
        id: Date.now(),
        ...newAccount,
        name: newAccount.name.trim(),
        username: formattedUsername,
      },
    ]);
    setNewAccount({
      name: '',
      username: '',
      unit: 'Ban Chấp Hành',
      role: 'Ủy viên Ban chấp hành',
      permission: 'Đoàn viên',
    });
    setShowAccountModal(false);
  };

  const handleCreateActivity = (e) => {
    e.preventDefault();
    if (!newActivity.title.trim()) return;
    setActivities((prev) => [
      {
        id: Date.now(),
        title: newActivity.title.trim(),
        category: newActivity.category,
        date: newActivity.date || '2026-12-15',
        status: newActivity.status,
      },
      ...prev,
    ]);
    setNewActivity({
      title: '',
      category: 'Hoạt động thường kỳ',
      date: '',
      status: 'Đã mở đăng ký',
    });
    setShowActivityModal(false);
    setActiveSection('register_activity');
  };

  const filteredAccounts = accounts.filter((acc) => {
    const q = searchQuery.toLowerCase();
    return (
      acc.name.toLowerCase().includes(q) ||
      acc.username.toLowerCase().includes(q) ||
      acc.unit.toLowerCase().includes(q) ||
      acc.role.toLowerCase().includes(q)
    );
  });

  const masterMeta = {
    units: {
      title: '1. Đơn vị',
      addLabel: '+ Thêm đơn vị',
      extraLabel: 'Mã đơn vị',
      extraPlaceholder: 'VD: CD01',
      items: masterData.units,
      extraKey: 'code',
    },
    positions: {
      title: '2. Chức vụ',
      addLabel: '+ Thêm chức vụ',
      extraLabel: 'Cấp quản lý',
      extraPlaceholder: 'VD: Chi đoàn / BCH',
      items: masterData.positions,
      extraKey: 'level',
    },
    boards: {
      title: '3. Ban chuyên môn',
      addLabel: '+ Thêm ban chuyên môn',
      extraLabel: 'Trưởng ban / Phụ trách',
      extraPlaceholder: 'VD: Nguyễn Văn A',
      items: masterData.specializedBoards,
      extraKey: 'head',
    },
  };

  return (
    <div className="flex min-h-screen bg-gray-100 text-slate-800">
      <aside className="w-64 bg-slate-900 text-white p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="font-bold text-base border-b border-slate-700 pb-3 tracking-wide">
            Đ QUẢN LÝ ĐOÀN VIÊN
          </div>
          <div className="text-[11px] uppercase tracking-wider text-slate-400 mt-3 mb-2">
            Ban Chấp Hành
          </div>

          <nav className="space-y-2 text-sm">
            <div>
              <button
                type="button"
                onClick={() => toggleMenu('hoatDong')}
                className="w-full flex justify-between items-center p-2 rounded hover:bg-slate-800 transition"
              >
                <span className="flex items-center gap-2">
                  <FaCalendarAlt className="text-slate-300" />
                  Danh Sách Hoạt Động
                </span>
                {openMenus.hoatDong ? <FaChevronUp /> : <FaChevronDown />}
              </button>
              {openMenus.hoatDong && (
                <div className="pl-5 pt-1.5 space-y-1 text-slate-300">
                  {['Hoạt động thường kỳ', 'Hoạt động năm học', 'Hoạt động đã tham gia'].map(
                    (label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => {
                          setActiveSection('activity_list');
                          setActivitySubFilter(label);
                        }}
                        className="block w-full text-left py-1 px-2 rounded hover:bg-slate-800 hover:text-white"
                      >
                        └ {label}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                onClick={() => {
                  toggleMenu('dangHoatDong');
                  setActiveSection('register_activity');
                }}
                className={`w-full flex justify-between items-center p-2 rounded transition ${
                  activeSection === 'register_activity'
                    ? 'bg-purple-700 text-white'
                    : 'hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaPlus className="text-purple-300" />
                  Đăng Hoạt Động Mới
                </span>
                {openMenus.dangHoatDong ? <FaChevronUp /> : <FaChevronDown />}
              </button>
              {openMenus.dangHoatDong && (
                <div className="pl-5 pt-1.5 space-y-1 text-slate-300">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection('register_activity');
                      setNewActivity((prev) => ({ ...prev, category: 'Hoạt động thường kỳ' }));
                    }}
                    className="block w-full text-left py-1 px-2 rounded hover:bg-slate-800 hover:text-white"
                  >
                    └ Hoạt động thường kỳ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection('register_activity');
                      setNewActivity((prev) => ({ ...prev, category: 'Hoạt động năm học' }));
                    }}
                    className="block w-full text-left py-1 px-2 rounded hover:bg-slate-800 hover:text-white"
                  >
                    └ Hoạt động năm học
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection('register_activity');
                      setShowActivityModal(true);
                    }}
                    className="mt-1 w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-purple-600 hover:bg-purple-500 text-white font-medium"
                  >
                    <FaPlus size={12} /> Thêm hoạt động
                  </button>
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                onClick={() => {
                  toggleMenu('taiKhoan');
                  setActiveSection('accounts');
                }}
                className={`w-full flex justify-between items-center p-2 rounded transition ${
                  ['accounts', 'units', 'positions', 'boards'].includes(activeSection)
                    ? 'bg-cyan-700 text-white'
                    : 'hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaUserCog />
                  Tài Khoản & Phân Quyền
                </span>
                {openMenus.taiKhoan ? <FaChevronUp /> : <FaChevronDown />}
              </button>

              {openMenus.taiKhoan && (
                <div className="pl-4 pt-2 text-sm space-y-1">
                  <button
                    type="button"
                    onClick={() => setActiveSection('units')}
                    className={`w-full text-left py-1.5 px-2 rounded transition ${
                      activeSection === 'units'
                        ? 'bg-cyan-900 text-cyan-200 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    └ 1. Đơn vị
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('positions')}
                    className={`w-full text-left py-1.5 px-2 rounded transition ${
                      activeSection === 'positions'
                        ? 'bg-cyan-900 text-cyan-200 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    └ 2. Chức vụ
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('boards')}
                    className={`w-full text-left py-1.5 px-2 rounded transition ${
                      activeSection === 'boards'
                        ? 'bg-cyan-900 text-cyan-200 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    └ 3. Ban chuyên môn
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-cyan-600 flex items-center justify-center font-bold">
            N
          </div>
          <div className="text-xs">
            <div className="font-semibold">Nguyễn Hoàng Nhân</div>
            <div className="text-slate-400">Quản trị viên</div>
          </div>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-slate-800">HỆ THỐNG QUẢN LÝ ĐOÀN VIÊN</h1>
          <div className="text-sm text-slate-600">
            Xin chào, <span className="font-semibold">Nguyễn Hoàng Nhân</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-lg shadow-sm border-b-4 border-indigo-500">
            <div className="text-xs text-slate-500 uppercase font-semibold">Tổng số hoạt động</div>
            <div className="text-2xl font-bold mt-1">{activities.length + 23}</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border-b-4 border-emerald-500">
            <div className="text-xs text-slate-500 uppercase font-semibold">Hoạt động thường kỳ</div>
            <div className="text-2xl font-bold mt-1">10</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border-b-4 border-amber-500">
            <div className="text-xs text-slate-500 uppercase font-semibold">Hoạt động năm học</div>
            <div className="text-2xl font-bold mt-1">8</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-sm border-b-4 border-purple-500">
            <div className="text-xs text-slate-500 uppercase font-semibold">Hoạt động đã tham gia</div>
            <div className="text-2xl font-bold mt-1">7</div>
          </div>
        </div>

        {activeSection === 'register_activity' && (
          <div className="bg-white rounded-lg shadow-sm p-5 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-800">Đăng Hoạt Động Mới</h2>
                <p className="text-xs text-slate-500">
                  Tạo và quản lý các đợt đăng ký hoạt động của đoàn viên
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowActivityModal(true)}
                className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
              >
                <FaPlus /> Thêm hoạt động
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b text-slate-500 text-xs uppercase">
                    <th className="py-2.5 px-3">STT</th>
                    <th className="py-2.5 px-3">Tên hoạt động</th>
                    <th className="py-2.5 px-3">Phân loại</th>
                    <th className="py-2.5 px-3">Ngày tổ chức</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {activities.map((act, idx) => (
                    <tr key={act.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-medium">{act.title}</td>
                      <td className="py-2.5 px-3">{act.category}</td>
                      <td className="py-2.5 px-3">{act.date}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2.5 py-1 rounded-full text-xs bg-emerald-100 text-emerald-700 font-medium">
                          {act.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {['units', 'positions', 'boards'].includes(activeSection) && (
          <div className="bg-white rounded-lg shadow-sm p-5 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <h2 className="text-base font-bold text-slate-800">
                  Danh mục {masterMeta[activeSection].title}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveSection('accounts')}
                  className="text-xs text-cyan-700 hover:underline"
                >
                  ← Quay lại danh sách tài khoản
                </button>
              </div>

              <button
                type="button"
                onClick={() => openAddMasterModal(activeSection)}
                className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
              >
                <FaPlus /> {masterMeta[activeSection].addLabel}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b text-slate-500 text-xs uppercase">
                    <th className="py-2.5 px-3">STT</th>
                    <th className="py-2.5 px-3">Tên {masterMeta[activeSection].title.slice(3)}</th>
                    <th className="py-2.5 px-3">{masterMeta[activeSection].extraLabel}</th>
                    <th className="py-2.5 px-3">Ghi chú</th>
                    <th className="py-2.5 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {masterMeta[activeSection].items.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-semibold">{item.name}</td>
                      <td className="py-2.5 px-3">{item[masterMeta[activeSection].extraKey]}</td>
                      <td className="py-2.5 px-3 text-slate-600">{item.note}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteMasterItem(activeSection, item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-medium"
                        >
                          <FaTrash size={11} /> Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSection === 'accounts' && (
          <div className="bg-white rounded-lg shadow-sm p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tài khoản, họ tên, đơn vị, chức vụ..."
                className="w-full sm:w-80 border border-slate-300 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(true)}
                  className="flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-700 text-white px-3.5 py-2 rounded-lg text-sm font-medium"
                >
                  <FaPlus /> Thêm tài khoản
                </button>
                <button
                  type="button"
                  className="flex items-center gap-1.5 border border-slate-300 hover:bg-slate-50 px-3 py-2 rounded-lg text-sm"
                >
                  <FaFileExcel className="text-emerald-600" /> File excel mẫu
                </button>
                <button
                  type="button"
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg text-sm"
                >
                  <FaFileExport /> Xuất Excel
                </button>
                <button
                  type="button"
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm"
                >
                  <FaFileImport /> Nhập Excel
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base">Danh sách tài khoản hệ thống</h2>
              <span className="text-xs text-slate-500">
                Tổng: {filteredAccounts.length} tài khoản
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b text-slate-500 text-xs uppercase">
                    <th className="py-2.5 px-3">STT</th>
                    <th className="py-2.5 px-3">Họ tên đoàn viên</th>
                    <th className="py-2.5 px-3">Đơn vị</th>
                    <th className="py-2.5 px-3">Chức vụ</th>
                    <th className="py-2.5 px-3">Phân quyền</th>
                    <th className="py-2.5 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredAccounts.map((acc, idx) => (
                    <tr key={acc.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3">{idx + 1}</td>
                      <td className="py-3 px-3">
                        <span className="font-semibold">{acc.name}</span>{' '}
                        <span className="text-xs text-slate-400">({acc.username})</span>
                      </td>
                      <td className="py-3 px-3">{acc.unit}</td>
                      <td className="py-3 px-3">{acc.role}</td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-100 text-cyan-800">
                          {acc.permission}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5">
                        <button
                          type="button"
                          className="p-2 rounded bg-cyan-600 text-white hover:bg-cyan-700"
                          title="Chỉnh sửa"
                        >
                          <FaEdit size={12} />
                        </button>
                        <button
                          type="button"
                          className="p-2 rounded bg-amber-500 text-white hover:bg-amber-600"
                          title="Đổi quyền"
                        >
                          <FaKey size={12} />
                        </button>
                        {acc.username !== '@admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              setAccounts((prev) => prev.filter((item) => item.id !== acc.id))
                            }
                            className="p-2 rounded bg-rose-600 text-white hover:bg-rose-700"
                            title="Xóa"
                          >
                            <FaTrash size={12} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSection === 'activity_list' && (
          <div className="bg-white rounded-lg shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-base">Danh sách hoạt động — {activitySubFilter}</h2>
              <button
                type="button"
                onClick={() => setActiveSection('accounts')}
                className="text-xs text-cyan-700 hover:underline"
              >
                ← Quay lại trang chính
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Đang hiển thị chuyên mục: <strong>{activitySubFilter}</strong>. Bạn có thể chuyển sang{' '}
              <strong>Đăng Hoạt Động Mới</strong> ở thanh menu bên trái để thêm hoạt động mới.
            </p>
          </div>
        )}
      </main>

      {masterModal.open && masterModal.type && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveMasterItem}
            className="bg-white rounded-lg shadow-lg w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="font-bold text-base">{masterMeta[masterModal.type].addLabel}</h3>
              <button
                type="button"
                onClick={() => setMasterModal((prev) => ({ ...prev, open: false }))}
                className="text-slate-400 hover:text-slate-700"
              >
                <FaTimes />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Tên {masterMeta[masterModal.type].title.slice(3)} *
              </label>
              <input
                type="text"
                required
                value={masterModal.name}
                onChange={(e) => setMasterModal((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Nhập tên..."
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {masterMeta[masterModal.type].extraLabel}
              </label>
              <input
                type="text"
                value={masterModal.extra}
                onChange={(e) => setMasterModal((prev) => ({ ...prev, extra: e.target.value }))}
                placeholder={masterMeta[masterModal.type].extraPlaceholder}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Ghi chú</label>
              <input
                type="text"
                value={masterModal.note}
                onChange={(e) => setMasterModal((prev) => ({ ...prev, note: e.target.value }))}
                placeholder="Mô tả ngắn..."
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMasterModal((prev) => ({ ...prev, open: false }))}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-medium"
              >
                Lưu lại
              </button>
            </div>
          </form>
        </div>
      )}

      {showActivityModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreateActivity}
            className="bg-white rounded-lg shadow-lg w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="font-bold text-base">Thêm hoạt động mới</h3>
              <button
                type="button"
                onClick={() => setShowActivityModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <FaTimes />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Tên hoạt động *</label>
              <input
                type="text"
                required
                value={newActivity.title}
                onChange={(e) => setNewActivity((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="VD: Chiến dịch Xuân tình nguyện"
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Loại hoạt động</label>
              <select
                value={newActivity.category}
                onChange={(e) => setNewActivity((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                <option value="Hoạt động thường kỳ">Hoạt động thường kỳ</option>
                <option value="Hoạt động năm học">Hoạt động năm học</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Ngày tổ chức</label>
              <input
                type="date"
                value={newActivity.date}
                onChange={(e) => setNewActivity((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowActivityModal(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium"
              >
                Tạo hoạt động
              </button>
            </div>
          </form>
        </div>
      )}

      {showAccountModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreateAccount}
            className="bg-white rounded-lg shadow-lg w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="font-bold text-base">Thêm tài khoản đoàn viên</h3>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <FaTimes />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Họ tên đoàn viên *</label>
              <input
                type="text"
                required
                value={newAccount.name}
                onChange={(e) => setNewAccount((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Nhập họ tên..."
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Tên đăng nhập</label>
              <input
                type="text"
                value={newAccount.username}
                onChange={(e) => setNewAccount((prev) => ({ ...prev, username: e.target.value }))}
                placeholder="VD: @doanvien02"
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Đơn vị</label>
              <select
                value={newAccount.unit}
                onChange={(e) => setNewAccount((prev) => ({ ...prev, unit: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                {masterData.units.map((u) => (
                  <option key={u.id} value={u.name}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Chức vụ</label>
              <select
                value={newAccount.role}
                onChange={(e) => setNewAccount((prev) => ({ ...prev, role: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                {masterData.positions.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Phân quyền</label>
              <select
                value={newAccount.permission}
                onChange={(e) => setNewAccount((prev) => ({ ...prev, permission: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                <option value="Quản trị viên">Quản trị viên</option>
                <option value="Người đăng">Người đăng</option>
                <option value="Đoàn viên">Đoàn viên</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-medium"
              >
                Lưu tài khoản
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
import React, { useState } from 'react';
import { FaUserCog, FaCalendarAlt, FaPlus, FaFileExcel, FaFileExport, FaFileImport, FaChevronDown, FaChevronUp } from 'react-icons/fa';

export default function QuantriDoanVien() {
  const [openMenus, setOpenMenus] = useState({ hoatDong: true, dangHoatDong: false, taiKhoan: true });
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);

  const toggleMenu = (key) => setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="flex h-screen bg-gray-100">
      <aside className="w-64 bg-slate-900 text-white p-4">
        <h2 className="font-bold border-b border-slate-700 pb-2">QUẢN LÝ ĐOÀN VIÊN</h2>
        <nav className="mt-4 space-y-2">
          <div>
            <button onClick={() => toggleMenu('taiKhoan')} className="w-full flex justify-between items-center p-2 bg-cyan-700 rounded">
              <span>Tài Khoản & Phân Quyền</span>
              {openMenus.taiKhoan ? <FaChevronUp /> : <FaChevronDown />}
            </button>
            {openMenus.taiKhoan && (
              <div className="pl-4 pt-2 text-sm space-y-1">
                <div>└ 1. Đơn vị</div>
                <div>└ 2. Chức vụ</div>
                <div className="text-cyan-300 font-semibold">└ 3. Ban chuyên môn</div>
              </div>
            )}
          </div>
        </nav>
      </aside>
      <main className="flex-1 p-6">
        <button onClick={() => setShowAccountModal(true)} className="bg-cyan-600 text-white px-4 py-2 rounded">+ Thêm tài khoản</button>
      </main>
    </div>
  );
}

import { useState } from 'react';
import {
  Shield,
  ShieldAlert,
  Lock,
  Unlock,
  LogIn,
  Info,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';

// ==========================================
// TOAST & CÁC MODAL / MÀN HÌNH XÁC THỰC PHÒNG E2EE
// ==========================================

export function Toast({ message, type = 'info', onClose }) {
  if (!message) return null;

  return (
    <div className={`toast-container toast-${type}`}>
      <Info size={18} style={{ flexShrink: 0 }} />
      <span className="text-sm font-medium">{message}</span>
      <button onClick={onClose} className="toast-close ml-auto">
        <X size={15} />
      </button>
    </div>
  );
}

export function ShareModal({ isOpen, onClose, onConfirm }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setError('');
    setPassword('');
    setShowPassword(false);
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password) return;
    if (password.length < 6) {
      setError('Mật khẩu phải có tối thiểu 6 ký tự để bảo vệ chống dò mã (Brute-force).');
      return;
    }
    setError('');
    onConfirm(password);
    setPassword('');
    setShowPassword(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="bg-blue-600 p-6 text-white text-center">
          <Shield className="w-12 h-12 mx-auto mb-2 opacity-90" />
          <h2 className="text-xl font-bold">Khóa & Chia sẻ Tài liệu</h2>
          <p className="text-blue-100 text-sm mt-1">
            Dữ liệu sẽ được mã hóa đầu cuối (E2EE) trước khi rời khỏi thiết bị này.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tạo mật khẩu mã hóa
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error && e.target.value.length >= 6) {
                    setError('');
                  }
                }}
                placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)..."
                className={`w-full px-4 py-3 pr-11 border rounded-lg focus:ring-2 outline-none transition-all ${
                  error
                    ? 'border-red-400 focus:ring-red-300'
                    : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
                title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {error ? (
              <p className="text-xs text-red-600 mt-2 font-medium flex items-center gap-1">
                <ShieldAlert className="w-4 h-4 flex-shrink-0 text-red-500" />
                {error}
              </p>
            ) : (
              <p className="text-xs text-gray-500 mt-2 flex items-start gap-1">
                <ShieldAlert className="w-4 h-4 text-amber-500 flex-shrink-0" />
                Mật khẩu tối thiểu 6 ký tự để chống tấn công brute-force.
              </p>
            )}
          </div>
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={password.length < 6}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Mã hóa & Tạo Link
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function JoinRoomModal({ isOpen, onClose, onJoin }) {
  const [targetRoomId, setTargetRoomId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanRoomId = targetRoomId.trim();
    if (!cleanRoomId || !password.trim()) return;
    onJoin(cleanRoomId, password.trim());
    setTargetRoomId('');
    setPassword('');
    setShowPassword(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="bg-gray-900 p-6 text-white text-center">
          <LogIn className="w-12 h-12 mx-auto mb-2 opacity-90" />
          <h2 className="text-xl font-bold">Vào Phòng Cộng Tác</h2>
          <p className="text-gray-300 text-sm mt-1">
            Nhập mã phòng và mật khẩu giải mã để kết nối.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mã phòng (Room ID)
              </label>
              <input
                type="text"
                autoFocus
                value={targetRoomId}
                onChange={(e) => setTargetRoomId(e.target.value)}
                placeholder="Ví dụ: a1b2c3d4"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-gray-900 outline-hidden text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mật khẩu giải mã
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full px-4 py-2.5 pr-11 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-gray-900 outline-hidden text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!targetRoomId.trim() || !password.trim()}
              className="px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-medium transition-colors disabled:opacity-50 text-sm"
            >
              Kết nối ngay
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function UnlockScreen({ roomId, onUnlock, onCancel }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password) onUnlock(password);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center border border-gray-100">
        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-8 h-8 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Tài liệu đã bị khóa</h2>
        <p className="text-gray-500 mb-6 text-sm">
          Bạn đang truy cập tài liệu{' '}
          <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700 font-semibold">
            {roomId}
          </span>
          . Vui lòng nhập mật khẩu từ người tạo để giải mã E2EE.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="relative mb-4">
            <input
              type={showPassword ? 'text' : 'password'}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mật khẩu giải mã..."
              className="w-full px-4 py-3 pr-11 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-center transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
              title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          <div className="flex gap-2.5">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="w-1/2 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-colors text-sm"
              >
                Về bản nháp
              </button>
            )}
            <button
              type="submit"
              disabled={!password}
              className={`${onCancel ? 'w-1/2' : 'w-full'} py-3 bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50`}
            >
              <Unlock className="w-5 h-5" /> Mở khóa ngay
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

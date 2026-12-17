import { useState, useEffect } from 'react';
import {
  Shield,
  ShieldAlert,
  Share2,
  Copy,
  Check,
  Lock,
  FileText,
  FileEdit,
  Download,
  ChevronDown,
  LogIn,
  LogOut,
  Plus,
  Folder,
  Trash2,
  History,
} from 'lucide-react';

// ==========================================
// THANH HEADER KHÔNG GIAN LÀM VIỆC (WorkspaceHeader)
// ==========================================
export default function WorkspaceHeader({
  viewState,
  roomId,
  isCreator,
  hostDocsCount,
  title,
  effectiveReadOnly,
  isEnforcedByOwner,
  isLockedForViewers,
  decryptError,
  syncStatus,
  onlineUsers,
  currentUser,
  isHistoryOpen,
  historyRecordsCount,
  isExportOpen,
  isCopied,
  isRoomIdCopied,
  onOpenDocsDrawer,
  onTitleChange,
  onCreateNewDoc,
  onDeleteCurrentDoc,
  onRenameUser,
  onToggleHistory,
  onToggleExport,
  onExport,
  onJoinRequest,
  onShareRequest,
  onCopyRoomId,
  onCopyLink,
  onDisconnectRoom,
}) {
  const isShared = viewState === 'SHARED';
  const [isDocMenuOpen, setIsDocMenuOpen] = useState(false);

  useEffect(() => {
    if (!isDocMenuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsDocMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDocMenuOpen]);

  return (
    <header className="bg-white border-b border-gray-200 px-3 sm:px-5 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 relative z-20 shrink-0 shadow-xs">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {/* Menu Quản lý văn bản tích hợp trên biểu tượng tài liệu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsDocMenuOpen((prev) => !prev)}
            className="h-10 px-2.5 bg-slate-900 hover:bg-slate-800 rounded-xl flex items-center justify-center gap-1.5 text-white shrink-0 shadow-xs transition-colors cursor-pointer"
            title="Quản lý văn bản"
            aria-expanded={isDocMenuOpen}
            aria-haspopup="menu"
          >
            <FileEdit className="w-[18px] h-[18px] shrink-0" />
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-300 shrink-0 transition-transform duration-150 ${
                isDocMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isDocMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setIsDocMenuOpen(false)}
              />
              <div
                role="menu"
                className="absolute left-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-30 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="px-4 pt-1.5 pb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Quản lý văn bản
                </div>

                {isCreator && onOpenDocsDrawer && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsDocMenuOpen(false);
                      onOpenDocsDrawer();
                    }}
                    className="w-full text-left px-4 py-2.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Folder className="w-[18px] h-[18px] text-blue-600 shrink-0" />
                      <span className="truncate">Văn bản của tôi</span>
                    </span>
                    <span className="min-w-[26px] h-[26px] px-1.5 bg-blue-100 text-blue-600 text-xs font-bold rounded-full inline-flex items-center justify-center shrink-0">
                      {hostDocsCount}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsDocMenuOpen(false);
                    onCreateNewDoc?.();
                  }}
                  className="w-full text-left px-4 py-2.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-3"
                >
                  <Plus className="w-[18px] h-[18px] text-slate-500 shrink-0" />
                  <span>Tạo văn bản mới</span>
                </button>

                {isCreator && onDeleteCurrentDoc && (
                  <>
                    <div className="my-1.5 border-t border-slate-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsDocMenuOpen(false);
                        onDeleteCurrentDoc();
                      }}
                      className="w-full text-left px-4 py-2.5 text-[15px] font-medium text-red-600 hover:bg-red-50 transition-colors flex items-center gap-3"
                    >
                      <Trash2 className="w-[18px] h-[18px] text-red-500 shrink-0" />
                      <span>Xóa văn bản này</span>
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={title}
              onChange={effectiveReadOnly ? undefined : onTitleChange}
              readOnly={effectiveReadOnly}
              placeholder="Văn bản không tiêu đề"
              className={`text-base sm:text-lg font-bold text-gray-900 leading-tight bg-transparent border-b border-transparent ${
                effectiveReadOnly
                  ? 'cursor-default'
                  : 'hover:border-gray-300 focus:border-blue-500 focus:outline-none'
              } transition-all px-1 py-0.5 rounded ${
                isShared ? 'w-36 sm:w-48 xl:w-56' : 'w-44 sm:w-64'
              } truncate`}
              title={
                effectiveReadOnly
                  ? 'Văn bản đang ở chế độ chỉ đọc (khóa tiêu đề)'
                  : 'Nhấp để sửa tiêu đề văn bản (tự động đồng bộ E2EE)'
              }
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium mt-0.5 px-1">
            {viewState === 'LOCAL' ? (
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
                <FileText className="w-3 h-3 shrink-0" /> Bản nháp cục bộ
              </span>
            ) : decryptError ? (
              <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0"></span>
                <ShieldAlert className="w-3 h-3 shrink-0" /> {syncStatus}
              </span>
            ) : syncStatus === 'Đã kết nối E2EE' ? (
              <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shrink-0"></span>
                <Shield className="w-3 h-3 shrink-0" /> {syncStatus}
              </span>
            ) : (
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
                <Shield className="w-3 h-3 shrink-0" /> {syncStatus}
              </span>
            )}

            {isShared && isCreator && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-900 text-white whitespace-nowrap shrink-0">
                Chủ phòng
              </span>
            )}

            {isEnforcedByOwner ? (
              <span className="text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium whitespace-nowrap">
                <Lock className="w-3 h-3 text-amber-700 shrink-0" /> Bị khóa bởi chủ phòng
              </span>
            ) : effectiveReadOnly ? (
              <span className="text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium whitespace-nowrap">
                <Lock className="w-3 h-3 text-amber-700 shrink-0" /> Chỉ đọc
              </span>
            ) : isCreator && isLockedForViewers ? (
              <span className="text-blue-800 bg-blue-100/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium whitespace-nowrap">
                <Lock className="w-3 h-3 text-blue-700 shrink-0" /> Đang khóa người xem
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
        {isShared && (
          <div className="flex items-center gap-1.5 pr-2 border-r border-gray-200 shrink-0">
            <div
              className="flex items-center gap-1.5 bg-green-50 text-green-700 px-2 py-1 rounded-full text-xs font-semibold border border-green-200 whitespace-nowrap shrink-0"
              title={`${onlineUsers.length || 1} người đang trực tuyến`}
            >
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0"></span>
              <span className="hidden 2xl:inline">{onlineUsers.length || 1} trực tuyến</span>
              <span className="2xl:hidden">{onlineUsers.length || 1}</span>
            </div>

            <div className="flex -space-x-1.5 overflow-hidden shrink-0">
              {onlineUsers.slice(0, 3).map((u) => (
                <span
                  key={u.clientId}
                  title={u.name}
                  style={{ backgroundColor: u.color }}
                  className="inline-flex items-center justify-center w-6 h-6 rounded-full text-white text-[11px] font-bold ring-2 ring-white shadow-xs shrink-0"
                >
                  {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                </span>
              ))}
              {onlineUsers.length > 3 && (
                <span
                  title={onlineUsers
                    .slice(3)
                    .map((u) => u.name)
                    .join(', ')}
                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-200 text-gray-700 text-[10px] font-bold ring-2 ring-white shadow-xs shrink-0"
                >
                  +{onlineUsers.length - 3}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onRenameUser}
              className="hidden xl:flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 px-2 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              title="Bấm để đổi tên hiển thị của bạn"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: currentUser.color }}
              ></span>
              <span className="max-w-[92px] truncate">{currentUser.name}</span>
            </button>
          </div>
        )}

        {/* Nút xem Lịch sử chỉnh sửa */}
        {!decryptError && (
          <button
            type="button"
            onClick={onToggleHistory}
            className={`px-2.5 py-1.5 rounded-lg font-medium text-xs border shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              isHistoryOpen
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
            }`}
            title="Xem lịch sử chỉnh sửa (gom các lần sửa cách nhau tối đa 5 phút, tô màu theo người dùng)"
          >
            <History
              className={`w-3.5 h-3.5 shrink-0 ${isHistoryOpen ? 'text-white' : 'text-gray-600'}`}
            />
            <span className="hidden sm:inline">Lịch sử</span>
            {historyRecordsCount > 0 && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                  isHistoryOpen ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-700'
                }`}
              >
                {historyRecordsCount}
              </span>
            )}
          </button>
        )}

        {/* Menu Xuất file */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={onToggleExport}
            className="px-2.5 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-lg font-medium text-xs border border-gray-200 shadow-xs transition-all flex items-center gap-1 whitespace-nowrap"
            title="Xuất file về máy"
          >
            <Download className="w-3.5 h-3.5 text-gray-600 shrink-0" />
            <span className="hidden sm:inline">Xuất</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          </button>

          {isExportOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={onToggleExport} />
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                  Định dạng tải về
                </div>
                <button
                  onClick={() => onExport('md')}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                >
                  <span>Markdown</span>
                  <span className="text-xs text-gray-400 font-mono">.md</span>
                </button>
                <button
                  onClick={() => onExport('html')}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                >
                  <span>Trang Web (HTML)</span>
                  <span className="text-xs text-gray-400 font-mono">.html</span>
                </button>
                <button
                  onClick={() => onExport('txt')}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                >
                  <span>Văn bản thuần</span>
                  <span className="text-xs text-gray-400 font-mono">.txt</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Nhóm điều khiển Chia sẻ / Kết nối */}
        {viewState === 'LOCAL' ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onJoinRequest}
              className="px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-lg font-medium text-xs border border-gray-200 shadow-xs transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Vào phòng bằng mã</span>
            </button>
            <button
              onClick={onShareRequest}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-xs transition-colors flex items-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" /> Bật chia sẻ E2EE
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1 border border-gray-200 shrink-0">
            <button
              onClick={onCopyRoomId}
              className="text-xs text-gray-600 font-mono px-1.5 py-1 hover:bg-white rounded transition-colors flex items-center gap-1 whitespace-nowrap"
              title="Bấm để copy mã phòng"
            >
              <span>
                <span className="hidden 2xl:inline">Mã: </span>
                <strong>{roomId}</strong>
              </span>
              {isRoomIdCopied && (
                <span className="text-[10px] bg-green-600 text-white px-1 rounded">
                  Đã chép
                </span>
              )}
            </button>
            <button
              onClick={onCopyLink}
              className="px-2 py-1 bg-white hover:bg-gray-50 text-gray-700 rounded-md font-medium text-xs shadow-xs transition-all border border-gray-200 flex items-center gap-1 whitespace-nowrap"
              title="Sao chép đường dẫn mời vào phòng"
            >
              {isCopied ? (
                <Check className="w-3.5 h-3.5 text-green-600 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden xl:inline">{isCopied ? 'Đã chép' : 'Copy link'}</span>
            </button>
            <button
              onClick={onDisconnectRoom}
              className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-md font-medium text-xs transition-colors flex items-center gap-1 border border-red-200 whitespace-nowrap"
              title={
                isCreator ? 'Hủy phòng đối với tất cả thành viên' : 'Rời phòng về chế độ nháp'
              }
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{isCreator ? 'Huỷ chia sẻ' : 'Rời phòng'}</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

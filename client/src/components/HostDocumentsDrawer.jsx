import { useState, useEffect } from 'react';
import {
  Shield,
  FileText,
  X,
  Trash2,
  Plus,
  Search,
  FolderOpen,
  Clock,
} from 'lucide-react';
import { formatRelativeTime } from '../utils/hostStorage';

// ==========================================
// DANH SÁCH BẢN NHÁP & VĂN BẢN ĐÃ TẠO CỦA CHỦ PHÒNG (Slide-over Drawer)
// ==========================================
export default function HostDocumentsDrawer({
  isOpen,
  onClose,
  docs,
  activeDocId,
  activeRoomId,
  onSelectDoc,
  onCreateNewDoc,
  onDeleteDoc,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'LOCAL' | 'SHARED'
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setConfirmDeleteId(null);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sortedDocs = [...docs].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const localCount = sortedDocs.filter((d) => d.type === 'LOCAL').length;
  const sharedCount = sortedDocs.filter((d) => d.type === 'SHARED').length;

  const query = searchTerm.trim().toLowerCase();
  const filteredDocs = sortedDocs.filter((item) => {
    if (filterType !== 'ALL' && item.type !== filterType) return false;
    if (!query) return true;
    const matchTitle = (item.title || '').toLowerCase().includes(query);
    const matchPreview = (item.preview || '').toLowerCase().includes(query);
    const matchRoom = (item.roomId || '').toLowerCase().includes(query);
    return matchTitle || matchPreview || matchRoom;
  });

  const handleClose = () => {
    setConfirmDeleteId(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-r border-gray-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between gap-3 bg-gray-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 truncate">
                  Văn bản của tôi
                </h2>
                <span className="text-xs font-semibold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">
                  {sortedDocs.length}
                </span>
              </div>
              <p className="text-xs text-gray-500 truncate">
                Bản nháp & trang văn bản bạn đã tạo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-200/70 rounded-lg transition-colors"
            title="Đóng danh sách (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Create + Search + Filter */}
        <div className="p-4 border-b border-gray-100 space-y-3 bg-white">
          <button
            type="button"
            onClick={() => {
              setConfirmDeleteId(null);
              onCreateNewDoc();
            }}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm shadow-xs transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Tạo văn bản mới
          </button>

          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tiêu đề, nội dung hoặc mã phòng..."
              className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-hidden transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                title="Xóa từ khóa"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterType('ALL')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                filterType === 'ALL'
                  ? 'bg-gray-900 text-white shadow-2xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Tất cả ({sortedDocs.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('LOCAL')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                filterType === 'LOCAL'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              Bản nháp ({localCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('SHARED')}
              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                filterType === 'SHARED'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
              }`}
            >
              Chia sẻ ({sharedCount})
            </button>
          </div>
        </div>

        {/* Documents List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-gray-50/50">
          {filteredDocs.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400">
                <FileText className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-gray-700 mb-1">
                {sortedDocs.length === 0
                  ? 'Chưa có văn bản nào'
                  : 'Không tìm thấy văn bản phù hợp'}
              </p>
              <p className="text-xs text-gray-500">
                {sortedDocs.length === 0
                  ? 'Bấm "Tạo văn bản mới" ở trên để bắt đầu soạn thảo.'
                  : 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.'}
              </p>
            </div>
          ) : (
            filteredDocs.map((item) => {
              const isActive =
                (activeDocId && item.id === activeDocId) ||
                (activeRoomId && item.type === 'SHARED' && item.roomId === activeRoomId);
              const isConfirming = confirmDeleteId === item.id;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (isConfirming) return;
                    setConfirmDeleteId(null);
                    onSelectDoc(item);
                  }}
                  className={`group rounded-xl border p-3.5 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-50/70 border-blue-400 shadow-xs'
                      : 'bg-white border-gray-200 hover:border-blue-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="font-semibold text-sm text-gray-900 truncate">
                        {item.title || 'Văn bản không tiêu đề'}
                      </span>
                      {isActive && (
                        <span className="text-[10px] font-bold uppercase tracking-wide bg-blue-600 text-white px-1.5 py-0.5 rounded shrink-0">
                          Đang mở
                        </span>
                      )}
                    </div>

                    {!isConfirming ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(item.id);
                        }}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                        title="Xóa văn bản này"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteDoc(item);
                          }}
                          className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold rounded-md transition-colors"
                        >
                          Xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-medium rounded-md transition-colors"
                        >
                          Hủy
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-gray-500 truncate mb-2.5">
                    {item.preview ? (
                      item.preview
                    ) : (
                      <span className="italic text-gray-400">Chưa có nội dung...</span>
                    )}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    {item.type === 'SHARED' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100/80 text-blue-700 font-semibold">
                        <Shield className="w-3 h-3 shrink-0" />
                        <span>Chia sẻ</span>
                        {item.roomId && (
                          <span className="font-mono text-[10px] bg-white/80 px-1 rounded">
                            {item.roomId}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100/80 text-amber-800 font-semibold">
                        <FileText className="w-3 h-3 shrink-0" />
                        <span>Bản nháp</span>
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 text-gray-400 shrink-0">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(item.updatedAt || item.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}

import { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';

// ==========================================
// KHUNG CHAT PHÒNG MÃ HÓA E2EE (RoomChatPanel)
// ==========================================
export default function RoomChatPanel({
  isOpen,
  onClose,
  messages,
  userProfiles = {},
  currentClientId,
  currentUserId,
  onSendMessage,
}) {
  const [draft, setDraft] = useState('');
  const listEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && listEndRef.current) {
      listEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length]);

  if (!isOpen) return null;

  const formatTime = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/25 z-30 sm:hidden"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 right-0 z-40 w-[88vw] max-w-sm sm:static sm:z-auto sm:w-72 md:w-80 lg:w-96 sm:max-w-none h-full bg-white border-l border-gray-200 shadow-2xl sm:shadow-none flex flex-col shrink-0 overflow-hidden">
        <div className="px-4 py-3 bg-gray-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="font-semibold text-sm">Chat phòng</span>
            <span className="text-[11px] bg-white/15 text-gray-200 px-2 py-0.5 rounded-full">
              {messages.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Đóng khung chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-gray-50/70">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 text-gray-400">
              <MessageSquare className="w-9 h-9 mb-2 opacity-40" />
              <p className="text-sm font-medium text-gray-500">Chưa có tin nhắn nào</p>
              <p className="text-xs mt-1">
                Tin nhắn được mã hóa E2EE cùng khóa phòng và tự động xóa khi huỷ chia sẻ.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderUserId
                ? msg.senderUserId === currentUserId
                : msg.senderId === currentClientId;
              const liveProfile = msg.senderUserId ? userProfiles[msg.senderUserId] : null;
              const displayName = liveProfile?.name || msg.senderName || 'Thành viên';
              const displayColor = liveProfile?.color || msg.senderColor || '#2563eb';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    {!isMine && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: displayColor }}
                      />
                    )}
                    <span className="text-[11px] font-medium text-gray-500">
                      {isMine ? 'Bạn' : displayName}
                    </span>
                    <span className="text-[10px] text-gray-400">{formatTime(msg.timestamp)}</span>
                  </div>
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm break-words whitespace-pre-wrap shadow-xs ${
                      isMine
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-white text-gray-800 border border-gray-200 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={listEndRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-2.5 bg-white border-t border-gray-200 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nhập tin nhắn trao đổi..."
            maxLength={1000}
            className="flex-1 px-3.5 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            title="Gửi tin nhắn"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </>
  );
}

import { useState, useMemo } from 'react';
import {
  History,
  Clock,
  X,
  ChevronDown,
  ChevronRight,
  FileText,
} from 'lucide-react';
import {
  hexToRgba,
  formatHistoryClock,
  formatHistoryDate,
  formatHistoryFullTimestamp,
  formatHistoryRange,
} from '../../utils/editHistory';

// ==========================================
// CỘT PHẢI: DANH SÁCH CÁC BẢN GHI LỊCH SỬ (GOM THEO KHOẢNG 5 PHÚT)
// ==========================================
export default function HistorySidebar({
  records,
  selectedRecord,
  currentUser,
  onSelectRecord,
  onClose,
}) {
  const [expandedRecordIds, setExpandedRecordIds] = useState(() => new Set());
  const reversedRecords = useMemo(() => [...records].reverse(), [records]);

  const toggleExpandRecord = (id) => {
    setExpandedRecordIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <aside className="w-full md:w-80 lg:w-96 max-h-[42vh] md:max-h-none bg-white border-t md:border-t-0 md:border-l border-gray-200 flex flex-col shrink-0 overflow-hidden">
      <div className="px-4 py-3.5 bg-gray-900 text-white flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-400 shrink-0" />
            <h2 className="font-semibold text-sm truncate">Lịch sử chỉnh sửa</h2>
            <span className="text-[11px] bg-white/15 text-gray-200 px-2 py-0.5 rounded-full font-semibold">
              {records.length}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 mt-0.5">
            Các chỉnh sửa cách nhau ≤ 5 phút gom thành 1 bản ghi
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
          title="Đóng lịch sử"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-gray-50/70">
        {reversedRecords.length === 0 ? (
          <div className="py-10 px-4 text-center text-gray-400">
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs font-medium text-gray-500">Chưa có bản ghi nào</p>
          </div>
        ) : (
          reversedRecords.map((rec, revIdx) => {
            const isSelected = selectedRecord && rec.id === selectedRecord.id;
            const isCurrent = revIdx === 0;
            const hasMultipleTurns = rec.entries.length > 1;
            const isExpanded = expandedRecordIds.has(rec.id);

            return (
              <div
                key={rec.id}
                onClick={() => onSelectRecord(rec.id)}
                className={`rounded-xl border p-3 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50/80 border-blue-500 shadow-xs'
                    : 'bg-white border-gray-200 hover:border-blue-300 hover:shadow-2xs'
                }`}
              >
                {/* Thời gian lưu bản ghi */}
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                      <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{formatHistoryDate(rec.savedAt)}</span>
                      <span className="text-gray-400">·</span>
                      <span className="font-mono text-blue-700">
                        {formatHistoryRange(rec.startedAt, rec.savedAt)}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400 mt-0.5 pl-5">
                      Lưu lúc: {formatHistoryFullTimestamp(rec.savedAt)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isCurrent && (
                      <span className="text-[10px] font-bold bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
                        Hiện tại
                      </span>
                    )}
                    {rec.isBaseline && (
                      <span className="text-[10px] font-bold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                        Bản gốc
                      </span>
                    )}
                    {rec.isRestore && (
                      <span className="text-[10px] font-bold bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">
                        Khôi phục
                      </span>
                    )}
                  </div>
                </div>

                {/* Danh sách người dùng chỉnh sửa trong bản ghi này kèm màu riêng */}
                <div className="flex flex-wrap items-center gap-1.5 mt-2 pl-5">
                  {rec.contributors.map((c) => {
                    const isMe = currentUser && c.authorId === currentUser.id;
                    return (
                      <span
                        key={c.authorId}
                        className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: hexToRgba(c.authorColor, 0.12),
                          borderColor: hexToRgba(c.authorColor, 0.35),
                          color: '#1f2937',
                        }}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: c.authorColor }}
                        />
                        <span className="truncate max-w-[130px]">
                          {c.authorName}
                          {isMe ? ' (Bạn)' : ''}
                        </span>
                      </span>
                    );
                  })}
                </div>

                {/* Chi tiết các lượt chỉnh sửa trong cùng phiên 5 phút */}
                {hasMultipleTurns && (
                  <div className="mt-2 pl-5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpandRecord(rec.id);
                      }}
                      className="text-[11px] text-gray-500 hover:text-blue-600 font-medium inline-flex items-center gap-1"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3 h-3" />
                      ) : (
                        <ChevronRight className="w-3 h-3" />
                      )}
                      <span>
                        {rec.entries.length} lượt chỉnh sửa trong cùng phiên (≤ 5 phút)
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-1.5 space-y-1 border-l-2 border-gray-200 pl-2.5">
                        {[...rec.entries].reverse().map((turn) => (
                          <div
                            key={turn.id}
                            className="flex items-center justify-between gap-2 text-[11px] text-gray-600"
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: turn.authorColor }}
                              />
                              <span className="truncate font-medium">
                                {turn.authorName}
                              </span>
                            </span>
                            <span className="font-mono text-[10px] text-gray-400 shrink-0">
                              {formatHistoryClock(turn.timestamp, true)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

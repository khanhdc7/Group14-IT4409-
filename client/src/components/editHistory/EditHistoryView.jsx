import React, { useState, useMemo, useEffect } from 'react';
import {
  History,
  RotateCcw,
  ArrowLeft,
  Users,
  Eye,
  EyeOff,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  computeRecordDiffView,
  hexToRgba,
  formatHistoryClock,
  formatHistoryFullTimestamp,
} from '../../utils/editHistory';
import HistorySidebar from './HistorySidebar';

// Áp dụng các Mark định dạng gốc của TipTap lên nội dung chữ trong chế độ xem lịch sử
function renderMarkedText(text, marks = []) {
  if (!marks || marks.length === 0) return text;

  const style = {};
  let isBold = false;
  let isItalic = false;
  let isUnderline = false;
  let isStrike = false;
  let isCode = false;

  for (const m of marks) {
    if (m.type === 'bold') isBold = true;
    else if (m.type === 'italic') isItalic = true;
    else if (m.type === 'underline') isUnderline = true;
    else if (m.type === 'strike') isStrike = true;
    else if (m.type === 'code') isCode = true;
    else if (m.type === 'textColor' && m.attrs?.color) style.color = m.attrs.color;
    else if (m.type === 'fontSize' && m.attrs?.size) style.fontSize = m.attrs.size;
    else if (m.type === 'fontFamily' && m.attrs?.family) style.fontFamily = m.attrs.family;
  }

  let el = text;
  if (isCode) {
    el = (
      <code className="bg-slate-100 text-slate-900 px-1 py-0.5 rounded text-[0.875em] font-mono">
        {el}
      </code>
    );
  }
  if (isBold) el = <strong>{el}</strong>;
  if (isItalic) el = <em>{el}</em>;
  if (isUnderline) el = <u>{el}</u>;
  if (isStrike) el = <s>{el}</s>;

  if (Object.keys(style).length > 0) {
    return <span style={style}>{el}</span>;
  }
  return el;
}

// ==========================================
// GIAO DIỆN XEM LỊCH SỬ CHỈNH SỬA (EditHistoryView)
// ==========================================
export default function EditHistoryView({
  records,
  assetsMap,
  currentUser,
  isReadOnly,
  onClose,
  onRestoreRecord,
}) {
  const [selectedRecordId, setSelectedRecordId] = useState(() =>
    records.length > 0 ? records[records.length - 1].id : null
  );
  const [viewMode, setViewMode] = useState('record'); // 'record' | 'cumulative'
  const [showDeletions, setShowDeletions] = useState(true);
  const [focusedAuthorId, setFocusedAuthorId] = useState(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const selectedIndex = useMemo(() => {
    if (records.length === 0) return -1;
    const idx = records.findIndex((r) => r.id === selectedRecordId);
    return idx !== -1 ? idx : records.length - 1;
  }, [records, selectedRecordId]);

  const selectedRecord = selectedIndex >= 0 ? records[selectedIndex] : null;
  const isLatestRecord = selectedIndex === records.length - 1;

  const diffData = useMemo(() => {
    if (selectedIndex < 0) return null;
    return computeRecordDiffView(records, selectedIndex, viewMode);
  }, [records, selectedIndex, viewMode]);

  const resolveImageSrc = (tok) => {
    if (tok.src) return tok.src;
    if (tok.assetRef && assetsMap) {
      return typeof assetsMap.get === 'function'
        ? assetsMap.get(tok.assetRef)
        : assetsMap[tok.assetRef];
    }
    return '';
  };

  const renderAttributedToken = (tok, key) => {
    if (tok.kind === 'hr') {
      return <hr key={key} className="my-4 border-gray-300" />;
    }

    if (tok.kind === 'image') {
      if (tok.isDeleted && (!showDeletions || viewMode === 'cumulative')) {
        return null;
      }
      const src = resolveImageSrc(tok);
      const alignClass =
        tok.align === 'left'
          ? 'mr-auto ml-0'
          : tok.align === 'right'
          ? 'ml-auto mr-0'
          : 'mx-auto';

      const highlightAuthor = tok.isDeleted ? tok.deletedBy : tok;
      const isHighlighted =
        (tok.status === 'added' || tok.status === 'deleted') && highlightAuthor?.authorColor;
      const isDimmed =
        focusedAuthorId &&
        isHighlighted &&
        highlightAuthor.authorId !== focusedAuthorId;

      return (
        <div
          key={key}
          className={`my-3 relative ${alignClass}`}
          style={{
            width: tok.width || '50%',
            maxWidth: '100%',
            opacity: isDimmed ? 0.35 : tok.isDeleted ? 0.6 : 1,
          }}
        >
          {isHighlighted && (
            <div
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-t-md text-white mb-0.5"
              style={{ backgroundColor: highlightAuthor.authorColor }}
            >
              <span>{tok.isDeleted ? '− Đã xóa ảnh:' : '+ Đã chèn ảnh:'}</span>
              <span>{highlightAuthor.authorName}</span>
            </div>
          )}
          <div
            className="rounded-lg overflow-hidden"
            style={
              isHighlighted
                ? {
                    border: `2.5px ${tok.isDeleted ? 'dashed' : 'solid'} ${highlightAuthor.authorColor}`,
                    backgroundColor: hexToRgba(highlightAuthor.authorColor, 0.08),
                    padding: '4px',
                  }
                : undefined
            }
          >
            {src ? (
              <img
                src={src}
                alt={tok.alt || 'Hình ảnh'}
                className="w-full h-auto rounded block"
              />
            ) : (
              <div className="p-4 text-xs text-gray-400 bg-gray-100 text-center rounded">
                [Hình ảnh: {tok.alt || 'không có nguồn'}]
              </div>
            )}
          </div>
        </div>
      );
    }

    if (tok.kind !== 'text') return null;

    if (tok.isDeleted) {
      if (!showDeletions || viewMode === 'cumulative') return null;
      const del = tok.deletedBy || {};
      const color = del.authorColor || '#dc2626';
      const isDimmed = focusedAuthorId && del.authorId !== focusedAuthorId;
      return (
        <span
          key={key}
          className="history-diff-deleted"
          style={{
            backgroundColor: hexToRgba(color, isDimmed ? 0.04 : 0.13),
            color: isDimmed ? '#9ca3af' : color,
            borderColor: hexToRgba(color, isDimmed ? 0.15 : 0.45),
            opacity: isDimmed ? 0.45 : 1,
          }}
          title={`${del.authorName || 'Thành viên'} đã xóa lúc ${formatHistoryClock(del.timestamp, true)}`}
        >
          {renderMarkedText(tok.text, tok.marks)}
        </span>
      );
    }

    if (tok.status === 'added' && tok.authorColor) {
      const color = tok.authorColor;
      const isDimmed = focusedAuthorId && tok.authorId !== focusedAuthorId;
      return (
        <span
          key={key}
          className="history-diff-added"
          style={{
            backgroundColor: hexToRgba(color, isDimmed ? 0.04 : 0.2),
            borderBottomColor: isDimmed ? 'transparent' : color,
            boxShadow: isDimmed ? 'none' : `inset 0 -2px 0 ${color}`,
          }}
          title={`${tok.authorName || 'Thành viên'} đã thêm lúc ${formatHistoryClock(tok.timestamp, true)}`}
        >
          {renderMarkedText(tok.text, tok.marks)}
        </span>
      );
    }

    return <React.Fragment key={key}>{renderMarkedText(tok.text, tok.marks)}</React.Fragment>;
  };

  const renderVisualBlock = (block, idx) => {
    const visibleTokens = block.tokens.filter(
      (t) => !(t.isDeleted && (!showDeletions || viewMode === 'cumulative'))
    );

    if (block.isDeleted && (!showDeletions || viewMode === 'cumulative')) {
      return null;
    }

    const innerContent =
      visibleTokens.length > 0
        ? visibleTokens.map((tok, tIdx) => renderAttributedToken(tok, `${idx}-${tIdx}`))
        : '\u00A0';

    if (block.blockType === 'image') {
      return <div key={idx}>{innerContent}</div>;
    }

    if (block.blockType === 'horizontalRule') {
      return <hr key={idx} className="my-4 border-gray-300" />;
    }

    const deletedBlockClass = block.isDeleted ? 'opacity-80' : '';

    if (block.blockType === 'heading') {
      return block.level === 1 ? (
        <h1 key={idx} className={deletedBlockClass}>
          {innerContent}
        </h1>
      ) : (
        <h2 key={idx} className={deletedBlockClass}>
          {innerContent}
        </h2>
      );
    }

    if (block.blockType === 'blockquote') {
      return (
        <blockquote key={idx} className={deletedBlockClass}>
          {innerContent}
        </blockquote>
      );
    }

    if (block.blockType === 'codeBlock') {
      return (
        <pre key={idx} className={deletedBlockClass}>
          <code>{innerContent}</code>
        </pre>
      );
    }

    return (
      <p key={idx} className={deletedBlockClass}>
        {innerContent}
      </p>
    );
  };

  const handleRestoreClick = () => {
    if (!selectedRecord || isReadOnly) return;
    const savedLabel = formatHistoryFullTimestamp(selectedRecord.savedAt);
    if (
      window.confirm(
        `Khôi phục nội dung tài liệu về bản ghi lúc ${savedLabel}?\n(Bản hiện tại vẫn được giữ lại trong lịch sử chỉnh sửa.)`
      )
    ) {
      onRestoreRecord(selectedRecord);
    }
  };

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col md:flex-row overflow-hidden bg-gray-50">
      {/* Cột trái: Thanh điều khiển xem trước + Chú giải màu + Văn bản đã tô màu */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0"
              title="Quay lại chỉnh sửa văn bản (Esc)"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại soạn thảo</span>
            </button>

            {selectedRecord && (
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                    Bản ghi lưu lúc {formatHistoryFullTimestamp(selectedRecord.savedAt)}
                  </span>
                  {isLatestRecord && (
                    <span className="text-[10px] font-bold uppercase tracking-wide bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                      Mới nhất
                    </span>
                  )}
                  {selectedRecord.isRestore && (
                    <span className="text-[10px] font-bold uppercase tracking-wide bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                      Bản khôi phục
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-gray-100 p-0.5 rounded-lg border border-gray-200 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('record')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 ${
                  viewMode === 'record'
                    ? 'bg-white text-blue-700 shadow-2xs font-semibold'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
                title="Chỉ tô màu các phần được chỉnh sửa trong bản ghi 5 phút này"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Thay đổi bản ghi</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cumulative')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 ${
                  viewMode === 'cumulative'
                    ? 'bg-white text-blue-700 shadow-2xs font-semibold'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
                title="Tô màu toàn bộ nội dung văn bản theo màu của từng người đã viết"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Màu toàn văn bản</span>
              </button>
            </div>

            {viewMode === 'record' && (
              <button
                type="button"
                onClick={() => setShowDeletions((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 ${
                  showDeletions
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
                title="Bật/tắt hiển thị các đoạn chữ đã bị xóa trong bản ghi này"
              >
                {showDeletions ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                <span>Phần đã xóa</span>
              </button>
            )}

            {!isReadOnly && selectedRecord && !isLatestRecord && (
              <button
                type="button"
                onClick={handleRestoreClick}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5"
                title="Khôi phục tài liệu về đúng phiên bản tại thời điểm này"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục bản này</span>
              </button>
            )}
          </div>
        </div>

        {/* Thanh chú giải màu sắc theo người dùng */}
        {diffData && diffData.statsByAuthor.length > 0 && (
          <div className="bg-blue-50/40 border-b border-gray-200 px-4 sm:px-6 py-2 flex flex-wrap items-center gap-2 text-xs shrink-0">
            <span className="text-gray-500 font-semibold flex items-center gap-1 mr-1">
              <Users className="w-3.5 h-3.5" />
              Màu người sửa:
            </span>
            {diffData.statsByAuthor.map((st) => {
              const isMe = currentUser && st.authorId === currentUser.id;
              const isFocused = focusedAuthorId === st.authorId;
              return (
                <button
                  key={st.authorId}
                  type="button"
                  onClick={() =>
                    setFocusedAuthorId((prev) => (prev === st.authorId ? null : st.authorId))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all ${
                    isFocused
                      ? 'ring-2 ring-offset-1 shadow-xs font-semibold'
                      : focusedAuthorId
                      ? 'opacity-50 hover:opacity-80'
                      : 'hover:shadow-2xs'
                  }`}
                  style={{
                    backgroundColor: hexToRgba(st.authorColor, 0.12),
                    borderColor: hexToRgba(st.authorColor, 0.45),
                    color: '#1f2937',
                    ...(isFocused ? { '--tw-ring-color': st.authorColor } : {}),
                  }}
                  title="Bấm để lọc nổi bật chỉnh sửa của người dùng này"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: st.authorColor }}
                  />
                  <span className="font-semibold">
                    {st.authorName}
                    {isMe ? ' (Bạn)' : ''}
                  </span>
                  {(st.addedWords > 0 || st.deletedWords > 0) && (
                    <span className="text-[11px] font-mono text-gray-600 ml-0.5">
                      {st.addedWords > 0 && (
                        <span className="text-emerald-700 font-semibold">+{st.addedWords}</span>
                      )}
                      {st.addedWords > 0 && st.deletedWords > 0 && ' / '}
                      {st.deletedWords > 0 && (
                        <span className="text-rose-600 font-semibold">-{st.deletedWords}</span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
            {focusedAuthorId && (
              <button
                type="button"
                onClick={() => setFocusedAuthorId(null)}
                className="text-[11px] text-blue-600 hover:underline font-medium ml-1"
              >
                Hiện tất cả
              </button>
            )}
          </div>
        )}

        {/* Trang giấy xem trước nội dung bản ghi */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-4xl mx-auto">
            {!selectedRecord || !diffData ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-xs">
                <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400">
                  <History className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-gray-800 mb-1">
                  Chưa có bản ghi lịch sử chỉnh sửa nào
                </h3>
                <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
                  Mọi thay đổi bạn hoặc cộng tác viên thực hiện sẽ được tự động ghi lại. Các lần chỉnh sửa cách nhau tối đa 5 phút sẽ được gom chung vào 1 bản ghi và tô màu riêng theo từng người dùng.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-6 sm:px-8 pt-6 pb-4 border-b border-gray-100 bg-gray-50/40">
                  <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    Tiêu đề tài liệu {diffData.titleChanged ? '(có chỉnh sửa)' : ''}
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">
                    {diffData.titleTokens.length > 0
                      ? diffData.titleTokens.map((tok, i) =>
                          renderAttributedToken(tok, `title-${i}`)
                        )
                      : selectedRecord.finalEntry?.title || 'Văn bản không tiêu đề'}
                  </div>
                </div>

                <div className="p-6 sm:p-8 min-h-[420px] tiptap text-gray-800 leading-relaxed">
                  {diffData.blocks.length === 0 ? (
                    <p className="text-gray-400 italic text-sm">
                      (Văn bản trống ở bản ghi này)
                    </p>
                  ) : (
                    diffData.blocks.map((block, idx) => renderVisualBlock(block, idx))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cột phải: Danh sách các bản ghi lịch sử */}
      <HistorySidebar
        records={records}
        selectedRecord={selectedRecord}
        currentUser={currentUser}
        onSelectRecord={(id) => {
          setSelectedRecordId(id);
          setFocusedAuthorId(null);
        }}
        onClose={onClose}
      />
    </div>
  );
}

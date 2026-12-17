import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, ChevronUp, ChevronDown, X } from 'lucide-react';
import {
  findVietnameseMatches,
  searchHighlightPluginKey,
} from '../extensions/searchHighlight';

// ==========================================
// THANH TÌM KIẾM & THAY THẾ CHUẨN HÓA DẤU TIẾNG VIỆT
// ==========================================
export default function SearchReplaceBar({ editor, isOpen, onClose, isReadOnly, onShowToast }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [matches, setMatches] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else if (editor && !editor.isDestroyed && editor.view) {
      editor.view.dispatch(
        editor.state.tr.setMeta(searchHighlightPluginKey, {
          matches: [],
          activeIndex: -1,
        })
      );
    }
  }, [isOpen, editor]);

  const recomputeMatches = useCallback(
    (preferredIndex = null) => {
      if (!editor || editor.isDestroyed || !editor.view) return;
      if (!isOpen || !searchQuery) {
        setMatches([]);
        setActiveIndex(-1);
        editor.view.dispatch(
          editor.state.tr.setMeta(searchHighlightPluginKey, {
            matches: [],
            activeIndex: -1,
          })
        );
        return;
      }

      const found = findVietnameseMatches(editor.state.doc, searchQuery, caseSensitive);
      setMatches(found);

      let nextActive = -1;
      if (found.length > 0) {
        if (preferredIndex !== null && preferredIndex >= 0 && preferredIndex < found.length) {
          nextActive = preferredIndex;
        } else {
          nextActive = activeIndex >= 0 && activeIndex < found.length ? activeIndex : 0;
        }
      }
      setActiveIndex(nextActive);

      editor.view.dispatch(
        editor.state.tr.setMeta(searchHighlightPluginKey, {
          matches: found,
          activeIndex: nextActive,
        })
      );
    },
    [editor, isOpen, searchQuery, caseSensitive, activeIndex]
  );

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => recomputeMatches(0), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, caseSensitive, isOpen]);

  useEffect(() => {
    if (!editor || !isOpen) return;
    const handleDocUpdate = ({ transaction }) => {
      if (transaction.docChanged) {
        recomputeMatches();
      }
    };
    editor.on('transaction', handleDocUpdate);
    return () => {
      editor.off('transaction', handleDocUpdate);
    };
  }, [editor, isOpen, recomputeMatches]);

  const navigateToMatch = (targetIndex) => {
    if (!editor || matches.length === 0) return;
    const wrappedIndex = ((targetIndex % matches.length) + matches.length) % matches.length;
    setActiveIndex(wrappedIndex);

    const targetMatch = matches[wrappedIndex];
    editor.view.dispatch(
      editor.state.tr.setMeta(searchHighlightPluginKey, {
        matches,
        activeIndex: wrappedIndex,
      })
    );

    try {
      const domPos = editor.view.coordsAtPos(targetMatch.from);
      if (domPos) {
        const activeEl = document.querySelector('.search-match-active');
        activeEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch {
      // Bỏ qua nếu vị trí nằm ngoài vùng hiển thị
    }
  };

  const handleReplaceCurrent = () => {
    if (!editor || isReadOnly || matches.length === 0 || activeIndex < 0) return;
    const currentMatch = matches[activeIndex];
    if (!currentMatch) return;

    const { state, view } = editor;
    const existingNode = state.doc.nodeAt(currentMatch.from);
    const marks = existingNode
      ? existingNode.marks
      : state.doc.resolve(currentMatch.from).marks();

    const tr = state.tr;
    if (replaceText) {
      tr.replaceWith(
        currentMatch.from,
        currentMatch.to,
        state.schema.text(replaceText, marks)
      );
    } else {
      tr.delete(currentMatch.from, currentMatch.to);
    }
    view.dispatch(tr.scrollIntoView());
  };

  const handleReplaceAll = () => {
    if (!editor || isReadOnly || matches.length === 0) return;
    const { state, view } = editor;
    const tr = state.tr;
    const count = matches.length;

    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i];
      const existingNode = state.doc.nodeAt(m.from);
      const marks = existingNode ? existingNode.marks : state.doc.resolve(m.from).marks();
      if (replaceText) {
        tr.replaceWith(m.from, m.to, state.schema.text(replaceText, marks));
      } else {
        tr.delete(m.from, m.to);
      }
    }

    view.dispatch(tr);
    if (onShowToast) {
      onShowToast(`Đã thay thế tất cả ${count} vị trí khớp!`, 'info');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="px-4 py-2.5 bg-blue-50/60 border-b border-blue-200/80 flex flex-wrap items-center gap-2.5 text-xs animate-in fade-in duration-150">
      <div className="flex items-center gap-1.5 flex-1 min-w-[260px]">
        <div className="relative flex-1 flex items-center">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (e.shiftKey) navigateToMatch(activeIndex - 1);
                else navigateToMatch(activeIndex + 1);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Tìm kiếm (VD: Hóa / Hoá đều khớp)..."
            className="w-full pl-8 pr-20 py-1.5 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-hidden text-xs text-gray-800"
          />
          <span className="absolute right-2 text-[11px] font-mono text-gray-500 select-none">
            {searchQuery
              ? matches.length > 0
                ? `${activeIndex + 1}/${matches.length}`
                : '0/0'
              : ''}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCaseSensitive(!caseSensitive)}
          className={`px-2 py-1.5 rounded-lg border font-mono font-bold text-xs transition-all shrink-0 ${
            caseSensitive
              ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
              : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-100'
          }`}
          title="Phân biệt chữ HOA / chữ thường"
        >
          Aa
        </button>

        <button
          type="button"
          onClick={() => navigateToMatch(activeIndex - 1)}
          disabled={matches.length === 0}
          className="p-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-lg disabled:opacity-40 transition-colors shrink-0"
          title="Kết quả trước (Shift+Enter)"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => navigateToMatch(activeIndex + 1)}
          disabled={matches.length === 0}
          className="p-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-lg disabled:opacity-40 transition-colors shrink-0"
          title="Kết quả tiếp theo (Enter)"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {!isReadOnly && (
        <div className="flex items-center gap-1.5 flex-1 min-w-[260px]">
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleReplaceCurrent();
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Thay thế bằng..."
            className="flex-1 px-3 py-1.5 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-hidden text-xs text-gray-800"
          />
          <button
            type="button"
            onClick={handleReplaceCurrent}
            disabled={matches.length === 0}
            className="px-2.5 py-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-blue-300 rounded-lg font-medium disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            title="Thay thế vị trí đang chọn"
          >
            Thay thế
          </button>
          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={matches.length === 0}
            className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 shadow-2xs"
            title="Thay thế tất cả các vị trí tìm thấy"
          >
            Thay tất cả
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onClose}
        className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-white rounded-lg transition-colors ml-auto shrink-0"
        title="Đóng thanh tìm kiếm (Esc)"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import { Extension, Node, Mark, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import {
  Shield,
  ShieldAlert,
  Share2,
  Copy,
  Check,
  Lock,
  Unlock,
  List,
  FileText,
  FileEdit,
  Users,
  Download,
  ChevronDown,
  ChevronUp,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading1,
  Heading2,
  Code,
  Quote,
  Undo,
  Redo,
  LogIn,
  LogOut,
  Info,
  X,
  Palette,
  Type,
  RotateCcw,
  Image as ImageIcon,
  Upload,
  Link as LinkIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Eye,
  EyeOff,
  Plus,
  Edit3,
  Search,
  FolderOpen,
  Clock,
  MessageSquare,
  Send
} from 'lucide-react';
import './index.css';
import './App.css';

// Extension gạch chân (Underline) cho TipTap
const Underline = Mark.create({
  name: 'underline',
  parseHTML() {
    return [{ tag: 'u' }, { style: 'text-decoration=underline' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['u', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      toggleUnderline: () => ({ commands }) => commands.toggleMark(this.name),
    };
  },
  addKeyboardShortcuts() {
    return {
      'Mod-u': () => this.editor.commands.toggleUnderline(),
      'Mod-U': () => this.editor.commands.toggleUnderline(),
    };
  },
});

// Extension đổi màu chữ (TextColor) cho TipTap
const TextColor = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.style.color?.replace(/['"]+/g, '') || null,
        renderHTML: (attributes) => {
          if (!attributes.color) return {};
          return { style: `color: ${attributes.color}` };
        },
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element) => (element.style.color ? {} : false),
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setTextColor:
        (color) =>
        ({ commands }) => {
          if (!color) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { color });
        },
      unsetTextColor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

// Extension đổi cỡ chữ (FontSize) cho TipTap
const FontSize = Mark.create({
  name: 'fontSize',
  addAttributes() {
    return {
      size: {
        default: null,
        parseHTML: (element) => element.style.fontSize?.replace(/['"]+/g, '') || null,
        renderHTML: (attributes) => {
          if (!attributes.size) return {};
          return { style: `font-size: ${attributes.size}` };
        },
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element) => (element.style.fontSize ? {} : false),
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setFontSize:
        (size) =>
        ({ commands }) => {
          if (!size) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { size });
        },
      unsetFontSize:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

// Extension đổi phông chữ (FontFamily) cho TipTap
const FontFamily = Mark.create({
  name: 'fontFamily',
  addAttributes() {
    return {
      family: {
        default: null,
        parseHTML: (element) => element.style.fontFamily?.replace(/['"]+/g, '') || null,
        renderHTML: (attributes) => {
          if (!attributes.family) return {};
          return { style: `font-family: ${attributes.family}` };
        },
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element) => (element.style.fontFamily ? {} : false),
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setFontFamily:
        (family) =>
        ({ commands }) => {
          if (!family) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { family });
        },
      unsetFontFamily:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

// Extension hình ảnh (CustomImage) hỗ trợ kéo thả vị trí, căn lề và chỉnh kích thước
const CustomImage = Node.create({
  name: 'image',
  group: 'block',
  draggable: true,
  selectable: true,
  atom: true,

  addAttributes() {
    return {
      src: {
        default: null,
      },
      alt: {
        default: 'Hình ảnh',
      },
      width: {
        default: '50%',
      },
      align: {
        default: 'center',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (element) => ({
          src: element.getAttribute('src'),
          alt: element.getAttribute('alt') || 'Hình ảnh',
          width: element.getAttribute('data-width') || element.style.width || '50%',
          align: element.getAttribute('data-align') || 'center',
        }),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const { width = '50%', align = 'center', src, alt } = HTMLAttributes;
    const alignStyle =
      align === 'left'
        ? 'margin-left: 0; margin-right: auto;'
        : align === 'right'
        ? 'margin-left: auto; margin-right: 0;'
        : 'margin-left: auto; margin-right: auto;';

    return [
      'img',
      mergeAttributes({
        src,
        alt,
        'data-width': width,
        'data-align': align,
        class: 'editor-image',
        style: `width: ${width}; max-width: 100%; height: auto; display: block; border-radius: 8px; margin-top: 12px; margin-bottom: 12px; ${alignStyle}`,
      }),
    ];
  },

  addCommands() {
    return {
      setImage:
        (options) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: options,
          }),
      updateImage:
        (options) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, options),
    };
  },
});

// ==========================================
// EXTENSION GẠCH ĐẦU DÒNG THÔNG MINH (SmartBullet)
// ==========================================
const ROMAN_VALUES = [
  ['M', 1000],
  ['CM', 900],
  ['D', 500],
  ['CD', 400],
  ['C', 100],
  ['XC', 90],
  ['L', 50],
  ['XL', 40],
  ['X', 10],
  ['IX', 9],
  ['V', 5],
  ['IV', 4],
  ['I', 1],
];

function romanToInt(roman) {
  let result = 0;
  let i = 0;
  const s = roman.toUpperCase();
  for (const [symbol, val] of ROMAN_VALUES) {
    while (s.startsWith(symbol, i)) {
      result += val;
      i += symbol.length;
    }
  }
  return result;
}

function intToRoman(num) {
  if (num <= 0 || num >= 4000) return String(num);
  let result = '';
  let n = num;
  for (const [symbol, val] of ROMAN_VALUES) {
    while (n >= val) {
      result += symbol;
      n -= val;
    }
  }
  return result;
}

const BULLET_MARKER_PATTERN = '[-+*•◦▪→]|\\d+\\.|[a-z]\\.|[A-Z]\\.|[IVXLCDM]+\\.';
const BULLET_FULL_REGEX = new RegExp(`^([ \\t]*)(${BULLET_MARKER_PATTERN})([ \\t]+)(.*)$`);
const BULLET_EMPTY_REGEX = new RegExp(`^([ \\t]*)(${BULLET_MARKER_PATTERN})([ \\t]*)$`);

function getNextBulletMarker(marker, prevMarker = null) {
  // 1. Ký hiệu cố định (-, +, *, •, ◦, ▪, →)
  if (['-', '+', '*', '•', '◦', '▪', '→'].includes(marker)) {
    return marker;
  }
  // 2. Số thứ tự (1., 2., 3....)
  if (/^\d+\.$/.test(marker)) {
    return `${parseInt(marker, 10) + 1}.`;
  }
  // 3. Chữ cái thường (a., b., c....)
  if (/^[a-z]\.$/.test(marker)) {
    const code = marker.charCodeAt(0);
    const nextChar = code < 122 ? String.fromCharCode(code + 1) : 'a';
    return `${nextChar}.`;
  }
  // 4. Số La Mã (I., II., III., IV., V....) hoặc chữ cái in hoa (A., B., C....)
  if (/^[IVXLCDM]+\.$/.test(marker)) {
    const rawRoman = marker.slice(0, -1);
    const isMultiCharRoman = rawRoman.length > 1;
    const isRomanSequence =
      isMultiCharRoman ||
      (marker === 'I.' && prevMarker !== 'H.') ||
      (marker === 'V.' && prevMarker === 'IV.') ||
      (marker === 'X.' && prevMarker === 'IX.');

    if (isRomanSequence) {
      const val = romanToInt(rawRoman);
      return `${intToRoman(val + 1)}.`;
    }
  }
  if (/^[A-Z]\.$/.test(marker)) {
    const code = marker.charCodeAt(0);
    const nextChar = code < 90 ? String.fromCharCode(code + 1) : 'A';
    return `${nextChar}.`;
  }
  return marker;
}

const SmartBullet = Extension.create({
  name: 'smartBullet',

  addCommands() {
    return {
      setSmartBullet:
        (marker) =>
        ({ state, dispatch }) => {
          const { selection } = state;
          const { $from } = selection;
          if ($from.parent.type.name !== 'paragraph') return false;

          const paragraphText = $from.parent.textContent;
          const blockStart = $from.start();
          const existingMatch =
            paragraphText.match(BULLET_FULL_REGEX) ||
            paragraphText.match(BULLET_EMPTY_REGEX);

          const tr = state.tr;
          if (existingMatch) {
            const [, leadingIndent, oldMarker, afterSpace] = existingMatch;
            const replaceFrom = blockStart + leadingIndent.length;
            const replaceTo = replaceFrom + oldMarker.length + (afterSpace ? afterSpace.length : 0);
            if (oldMarker === marker) {
              // Nếu chọn lại đúng loại gạch đầu dòng đang có thì gỡ bỏ
              tr.delete(replaceFrom, replaceTo);
            } else {
              // Đổi sang loại gạch đầu dòng mới nhưng giữ nguyên khoảng trắng đầu dòng
              const spaceAfter = afterSpace && afterSpace.length > 0 ? afterSpace : ' ';
              tr.insertText(`${marker}${spaceAfter}`, replaceFrom, replaceTo);
            }
          } else {
            const indentMatch = paragraphText.match(/^([ \t]*)/);
            const leadingIndent = indentMatch ? indentMatch[1] : '';
            const insertPos = blockStart + leadingIndent.length;
            tr.insertText(`${marker} `, insertPos);
          }

          if (dispatch) {
            dispatch(tr.scrollIntoView());
          }
          return true;
        },
      unsetSmartBullet:
        () =>
        ({ state, dispatch }) => {
          const { selection } = state;
          const { $from } = selection;
          if ($from.parent.type.name !== 'paragraph') return false;

          const paragraphText = $from.parent.textContent;
          const blockStart = $from.start();
          const existingMatch =
            paragraphText.match(BULLET_FULL_REGEX) ||
            paragraphText.match(BULLET_EMPTY_REGEX);

          if (!existingMatch) return false;
          const [, leadingIndent, oldMarker, afterSpace] = existingMatch;
          const deleteFrom = blockStart;
          const deleteTo =
            blockStart + leadingIndent.length + oldMarker.length + (afterSpace ? afterSpace.length : 0);

          if (dispatch) {
            dispatch(state.tr.delete(deleteFrom, deleteTo).scrollIntoView());
          }
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { state, view } = this.editor;
        const { selection } = state;
        const { $from, empty } = selection;
        if (!empty || $from.parent.type.name !== 'paragraph') return false;

        const paragraphText = $from.parent.textContent;
        const blockStart = $from.start();
        const blockEnd = $from.end();

        // Nếu dòng chỉ có gạch đầu dòng mà chưa nhập nội dung -> nhấn Enter sẽ xóa gạch đầu dòng để thoát danh sách
        const emptyBulletMatch = paragraphText.match(BULLET_EMPTY_REGEX);
        if (emptyBulletMatch) {
          const tr = state.tr.delete(blockStart, blockEnd);
          view.dispatch(tr.scrollIntoView());
          return true;
        }

        const match = paragraphText.match(BULLET_FULL_REGEX);
        if (!match) return false;

        const [, leadingIndent, marker, afterBulletSpace] = match;

        // Nếu con trỏ đang đứng trước gạch đầu dòng thì xuống dòng bình thường
        if ($from.parentOffset < leadingIndent.length + marker.length) {
          return false;
        }

        // Tìm gạch đầu dòng của dòng đầu tiên trong chuỗi danh sách hiện tại để căn lề ngang bằng với gạch đầu dòng đầu tiên
        let firstLineIndent = leadingIndent;
        let prevMarker = null;
        const currentIndex = $from.index(0);

        if (currentIndex > 0) {
          const prevNode = state.doc.child(currentIndex - 1);
          if (prevNode && prevNode.type.name === 'paragraph') {
            const prevMatch = prevNode.textContent.match(BULLET_FULL_REGEX);
            if (prevMatch) prevMarker = prevMatch[2];
          }

          for (let i = currentIndex - 1; i >= 0; i--) {
            const node = state.doc.child(i);
            if (node && node.type.name === 'paragraph') {
              const m =
                node.textContent.match(BULLET_FULL_REGEX) ||
                node.textContent.match(BULLET_EMPTY_REGEX);
              if (m) {
                firstLineIndent = m[1];
              } else {
                break;
              }
            } else {
              break;
            }
          }
        }

        const nextMarker = getNextBulletMarker(marker, prevMarker);
        const nextPrefix = `${firstLineIndent}${nextMarker}${afterBulletSpace}`;

        const tr = state.tr.split(selection.from);
        tr.insertText(nextPrefix, tr.selection.from);
        view.dispatch(tr.scrollIntoView());
        return true;
      },

      Tab: () => {
        const { state, view } = this.editor;
        const { selection } = state;
        const { $from } = selection;
        if ($from.parent.type.name !== 'paragraph') return false;

        const paragraphText = $from.parent.textContent;
        const blockStart = $from.start();
        const isBulletLine =
          BULLET_FULL_REGEX.test(paragraphText) ||
          BULLET_EMPTY_REGEX.test(paragraphText);

        if (isBulletLine) {
          // Chèn 4 khoảng trắng vào đầu dòng (trước gạch đầu dòng) để chỉnh khoảng trống
          const tr = state.tr.insertText('    ', blockStart);
          view.dispatch(tr.scrollIntoView());
          return true;
        }

        const tr = state.tr.insertText('    ', selection.from, selection.to);
        view.dispatch(tr.scrollIntoView());
        return true;
      },

      'Shift-Tab': () => {
        const { state, view } = this.editor;
        const { selection } = state;
        const { $from } = selection;
        if ($from.parent.type.name !== 'paragraph') return false;

        const paragraphText = $from.parent.textContent;
        const blockStart = $from.start();
        const leadingMatch = paragraphText.match(/^( {1,4}|\t)/);
        if (leadingMatch) {
          const removeLen = leadingMatch[0].length;
          const tr = state.tr.delete(blockStart, blockStart + removeLen);
          view.dispatch(tr.scrollIntoView());
        }
        return true;
      },

      Space: () => {
        const { state, view } = this.editor;
        const { selection } = state;
        const { $from, empty } = selection;
        if (!empty || $from.parent.type.name !== 'paragraph') return false;

        const paragraphText = $from.parent.textContent;
        const blockStart = $from.start();
        const emptyBulletMatch = paragraphText.match(BULLET_EMPTY_REGEX);

        // Khi vừa tạo gạch đầu dòng (chưa gõ chữ phía sau), nhấn Space sẽ đẩy gạch đầu dòng sang phải 1 khoảng trắng
        if (emptyBulletMatch) {
          const tr = state.tr.insertText(' ', blockStart);
          view.dispatch(tr.scrollIntoView());
          return true;
        }
        return false;
      },

      Backspace: () => {
        const { state, view } = this.editor;
        const { selection } = state;
        const { $from, empty } = selection;
        if (!empty || $from.parent.type.name !== 'paragraph') return false;

        const paragraphText = $from.parent.textContent;
        const blockStart = $from.start();
        const emptyBulletMatch = paragraphText.match(BULLET_EMPTY_REGEX);

        // Nếu đang ở dòng gạch đầu dòng trống có khoảng trắng phía trước, Backspace sẽ lùi gạch đầu dòng về trái 1 khoảng trắng
        if (emptyBulletMatch && $from.parentOffset === paragraphText.length) {
          const leadingIndent = emptyBulletMatch[1];
          if (leadingIndent.length > 0) {
            const tr = state.tr.delete(blockStart, blockStart + 1);
            view.dispatch(tr.scrollIntoView());
            return true;
          }
        }
        return false;
      },
    };
  },
});

// ==========================================
// BỘ CHUẨN HÓA DẤU THANH TIẾNG VIỆT & TÌM KIẾM (Search & Replace)
// ==========================================
// Bảng 12 nguyên âm tiếng Việt (thường & hoa) với 6 thanh điệu: [ngang, sắc, huyền, hỏi, ngã, nặng]
// Mỗi hàng giữ nguyên bản chất nguyên âm (a/ă/â, e/ê, o/ô/ơ, u/ư...), mỗi cột giữ nguyên thanh điệu (sắc != huyền...)
const VN_VOWEL_TABLE = [
  ['a', 'á', 'à', 'ả', 'ã', 'ạ'],
  ['ă', 'ắ', 'ằ', 'ẳ', 'ẵ', 'ặ'],
  ['â', 'ấ', 'ầ', 'ẩ', 'ẫ', 'ậ'],
  ['e', 'é', 'è', 'ẻ', 'ẽ', 'ẹ'],
  ['ê', 'ế', 'ề', 'ể', 'ễ', 'ệ'],
  ['i', 'í', 'ì', 'ỉ', 'ĩ', 'ị'],
  ['o', 'ó', 'ò', 'ỏ', 'õ', 'ọ'],
  ['ô', 'ố', 'ồ', 'ổ', 'ỗ', 'ộ'],
  ['ơ', 'ớ', 'ờ', 'ở', 'ỡ', 'ợ'],
  ['u', 'ú', 'ù', 'ủ', 'ũ', 'ụ'],
  ['ư', 'ứ', 'ừ', 'ử', 'ữ', 'ự'],
  ['y', 'ý', 'ỳ', 'ỷ', 'ỹ', 'ỵ'],
  ['A', 'Á', 'À', 'Ả', 'Ã', 'Ạ'],
  ['Ă', 'Ắ', 'Ằ', 'Ẳ', 'Ẵ', 'Ặ'],
  ['Â', 'Ấ', 'Ầ', 'Ẩ', 'Ẫ', 'Ậ'],
  ['E', 'É', 'È', 'Ẻ', 'Ẽ', 'Ẹ'],
  ['Ê', 'Ế', 'Ề', 'Ể', 'Ễ', 'Ệ'],
  ['I', 'Í', 'Ì', 'Ỉ', 'Ĩ', 'Ị'],
  ['O', 'Ó', 'Ò', 'Ỏ', 'Õ', 'Ọ'],
  ['Ô', 'Ố', 'Ồ', 'Ổ', 'Ỗ', 'Ộ'],
  ['Ơ', 'Ớ', 'Ờ', 'Ở', 'Ỡ', 'Ợ'],
  ['U', 'Ú', 'Ù', 'Ủ', 'Ũ', 'Ụ'],
  ['Ư', 'Ứ', 'Ừ', 'Ử', 'Ữ', 'Ự'],
  ['Y', 'Ý', 'Ỳ', 'Ỷ', 'Ỹ', 'Ỵ'],
];

const VN_CHAR_TO_INFO = new Map();
VN_VOWEL_TABLE.forEach((row, rowIdx) => {
  row.forEach((ch, toneIdx) => {
    VN_CHAR_TO_INFO.set(ch, { rowIdx, toneIdx });
  });
});

// Chuẩn hóa vị trí dấu thanh trên cụm nguyên âm liền nhau (VD: "Hoá" và "Hóa" cùng về "Hóa", nhưng "Hòa"/"Hoà" về "Hòa")
function canonicalizeVietnameseVowelClusters(chars) {
  const result = [...chars];
  let i = 0;
  while (i < result.length) {
    if (!VN_CHAR_TO_INFO.has(result[i])) {
      i++;
      continue;
    }
    let j = i;
    const tonePositions = [];
    while (j < result.length && VN_CHAR_TO_INFO.has(result[j])) {
      const info = VN_CHAR_TO_INFO.get(result[j]);
      if (info.toneIdx > 0) {
        tonePositions.push({ index: j, toneIdx: info.toneIdx });
      }
      j++;
    }
    const clusterLen = j - i;
    // Nếu cụm từ 2 nguyên âm trở lên và mang đúng 1 dấu thanh -> chuyển dấu thanh về nguyên âm đầu cụm
    if (clusterLen >= 2 && tonePositions.length === 1) {
      const clusterTone = tonePositions[0].toneIdx;
      for (let k = i; k < j; k++) {
        const info = VN_CHAR_TO_INFO.get(result[k]);
        result[k] = VN_VOWEL_TABLE[info.rowIdx][k === i ? clusterTone : 0];
      }
    }
    i = j;
  }
  return result;
}

// Chuẩn hóa chuỗi truy vấn tìm kiếm (hỗ trợ cả Unicode tổ hợp NFD và dựng sẵn NFC)
function normalizeVietnameseQuery(query, caseSensitive = false) {
  if (!query) return '';
  const nfc = query.normalize('NFC');
  const prepared = caseSensitive ? nfc : nfc.toLowerCase();
  const chars = Array.from(prepared);
  return canonicalizeVietnameseVowelClusters(chars).join('');
}

// Tìm tất cả vị trí khớp trong tài liệu ProseMirror kèm ánh xạ vị trí chính xác { from, to }
function findVietnameseMatches(pmDoc, searchQuery, caseSensitive = false) {
  const normQuery = normalizeVietnameseQuery(searchQuery, caseSensitive);
  if (!normQuery) return [];

  const matches = [];
  const COMBINING_MARK_REGEX = /[\u0300-\u036f]/;

  pmDoc.descendants((node, blockPos) => {
    if (!node.isTextblock) return true;

    const rawChars = [];
    const rawDocPos = [];

    node.forEach((child, offset) => {
      if (child.isText && child.text) {
        const basePos = blockPos + 1 + offset;
        for (let i = 0; i < child.text.length; i++) {
          rawChars.push(child.text[i]);
          rawDocPos.push(basePos + i);
        }
      } else {
        rawChars.push('\uFFFC');
        rawDocPos.push(blockPos + 1 + offset);
      }
    });

    if (rawChars.length === 0) return false;

    // Bước 1: Gom ký tự gốc + dấu tổ hợp NFD (nếu có) thành ký tự dựng sẵn NFC và lưu span vị trí trong doc
    const nfcChars = [];
    const charSpans = [];
    let idx = 0;
    while (idx < rawChars.length) {
      let endIdx = idx + 1;
      while (endIdx < rawChars.length && COMBINING_MARK_REGEX.test(rawChars[endIdx])) {
        endIdx++;
      }
      const chunk = rawChars.slice(idx, endIdx).join('').normalize('NFC');
      const formattedChunk = caseSensitive ? chunk : chunk.toLowerCase();
      const span = {
        from: rawDocPos[idx],
        to: rawDocPos[endIdx - 1] + 1,
      };
      for (const ch of formattedChunk) {
        nfcChars.push(ch);
        charSpans.push(span);
      }
      idx = endIdx;
    }

    // Bước 2: Chuẩn hóa vị trí dấu thanh trên các cụm nguyên âm (giữ nguyên độ dài 1-1 với charSpans)
    const canonicalText = canonicalizeVietnameseVowelClusters(nfcChars).join('');

    // Bước 3: Tìm tất cả vị trí khớp của normQuery trong canonicalText
    let searchStart = 0;
    while (searchStart <= canonicalText.length - normQuery.length) {
      const foundIdx = canonicalText.indexOf(normQuery, searchStart);
      if (foundIdx === -1) break;
      const endCharIdx = foundIdx + normQuery.length - 1;
      matches.push({
        from: charSpans[foundIdx].from,
        to: charSpans[endCharIdx].to,
      });
      searchStart = foundIdx + normQuery.length;
    }

    return false;
  });

  return matches;
}

const searchHighlightPluginKey = new PluginKey('searchHighlight');

const SearchHighlight = Extension.create({
  name: 'searchHighlight',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: searchHighlightPluginKey,
        state: {
          init() {
            return { matches: [], activeIndex: -1 };
          },
          apply(tr, prev) {
            const meta = tr.getMeta(searchHighlightPluginKey);
            if (meta) {
              return meta;
            }
            if (tr.docChanged && prev.matches.length > 0) {
              const mappedMatches = prev.matches
                .map((m) => ({
                  from: tr.mapping.map(m.from),
                  to: tr.mapping.map(m.to),
                }))
                .filter((m) => m.to > m.from);
              return {
                matches: mappedMatches,
                activeIndex:
                  prev.activeIndex >= mappedMatches.length
                    ? Math.max(0, mappedMatches.length - 1)
                    : prev.activeIndex,
              };
            }
            return prev;
          },
        },
        props: {
          decorations(state) {
            const pluginState = searchHighlightPluginKey.getState(state);
            if (!pluginState || !pluginState.matches || pluginState.matches.length === 0) {
              return DecorationSet.empty;
            }
            const decos = pluginState.matches.map((m, idx) =>
              Decoration.inline(m.from, m.to, {
                class:
                  idx === pluginState.activeIndex
                    ? 'search-match-active'
                    : 'search-match',
              })
            );
            return DecorationSet.create(state.doc, decos);
          },
        },
      }),
    ];
  },
});

// Hàm đọc và tối ưu dung lượng ảnh để đồng bộ E2EE mượt mà
function processImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('File không phải là hình ảnh'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const MAX_DIM = 1200;
        let { width, height } = img;
        if (width <= MAX_DIM && height <= MAX_DIM && file.size <= 500 * 1024) {
          resolve(dataUrl);
          return;
        }
        if (width > height && width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, 0.85));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ==========================================
// 1. LÕI MẬT MÃ: E2EE (Zero-Knowledge AES-GCM)
// ==========================================
const CREATOR_FLAG_PREFIX = 'e2ee_creator_';
const CREATOR_KEY_PREFIX = 'e2ee_creator_key_';

async function deriveAESKey(password, roomId, extractable = false) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const salt = enc.encode('it4409-room-salt-' + roomId);
  return await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    extractable,
    ['encrypt', 'decrypt']
  );
}

async function saveCreatorKeyToStorage(roomId, aesKey) {
  if (!roomId || !aesKey) return;
  try {
    const jwk = await crypto.subtle.exportKey('jwk', aesKey);
    localStorage.setItem(CREATOR_KEY_PREFIX + roomId, JSON.stringify(jwk));
  } catch (err) {
    console.error('Không thể lưu khóa chủ phòng:', err);
  }
}

async function loadCreatorKeyFromStorage(roomId) {
  if (!roomId) return null;
  const raw = localStorage.getItem(CREATOR_KEY_PREFIX + roomId);
  if (!raw) return null;
  const jwk = JSON.parse(raw);
  return await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function clearCreatorSession(roomId, removeCreatorFlag = true) {
  if (!roomId) return;
  localStorage.removeItem(CREATOR_KEY_PREFIX + roomId);
  if (removeCreatorFlag) {
    localStorage.removeItem(CREATOR_FLAG_PREFIX + roomId);
  }
}

// ==========================================
// 1B. LƯU TRỮ DANH SÁCH VĂN BẢN / BẢN NHÁP CỦA CHỦ PHÒNG (Host Documents)
// ==========================================
const HOST_DOCS_STORAGE_KEY = 'e2ee_host_docs_v1';
const DRAFT_STATE_PREFIX = 'e2ee_draft_state_';
const ACTIVE_LOCAL_DOC_KEY = 'e2ee_active_local_doc_id';

function uint8ArrayToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function extractDocPreview(yDoc, maxLen = 110) {
  if (!yDoc) return '';
  try {
    const fragment = yDoc.getXmlFragment('default');
    const parts = [];
    const walk = (node) => {
      if (!node) return;
      if (node instanceof Y.XmlText) {
        const text = node.toString();
        if (text) parts.push(text);
      } else if (typeof node.toArray === 'function') {
        const children = node.toArray();
        for (const child of children) {
          walk(child);
        }
        if (node instanceof Y.XmlElement && parts.length > 0) {
          parts.push(' ');
        }
      }
    };
    walk(fragment);
    const joined = parts.join('').replace(/\s+/g, ' ').trim();
    if (joined.length <= maxLen) return joined;
    return joined.slice(0, maxLen).trimEnd() + '…';
  } catch {
    return '';
  }
}

function loadHostDocs() {
  try {
    const raw = localStorage.getItem(HOST_DOCS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHostDocs(docs) {
  try {
    localStorage.setItem(HOST_DOCS_STORAGE_KEY, JSON.stringify(docs));
  } catch (err) {
    console.error('Không thể lưu danh sách văn bản:', err);
  }
}

function saveDraftState(docId, yDoc) {
  if (!docId || !yDoc) return true;
  try {
    const update = Y.encodeStateAsUpdate(yDoc);
    const encoded = uint8ArrayToBase64(update);
    localStorage.setItem(DRAFT_STATE_PREFIX + docId, encoded);
    return true;
  } catch (err) {
    console.error('Không thể lưu nội dung bản nháp:', err);
    return false;
  }
}

function loadDraftStateIntoDoc(docId, yDoc) {
  if (!docId || !yDoc) return false;
  try {
    const encoded = localStorage.getItem(DRAFT_STATE_PREFIX + docId);
    if (!encoded) return false;
    const bytes = base64ToUint8Array(encoded);
    if (bytes.length > 0) {
      Y.applyUpdate(yDoc, bytes);
    }
    return true;
  } catch (err) {
    console.error('Không thể nạp nội dung bản nháp:', err);
    return false;
  }
}

function deleteDraftState(docId) {
  if (!docId) return;
  localStorage.removeItem(DRAFT_STATE_PREFIX + docId);
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} ${dd}/${mo}`;
}

function getInitialAppState() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialRoomId = urlParams.get('room');
  const initialReadOnly =
    urlParams.get('mode') === 'readonly' || urlParams.get('mode') === 'view';
  const isGuestInvite =
    urlParams.get('join') === '1' || urlParams.get('role') === 'guest';
  const savedDocs = loadHostDocs();

  if (initialRoomId) {
    const matchedDoc = savedDocs.find((d) => d.roomId === initialRoomId);
    const isStoredCreator =
      !isGuestInvite &&
      (localStorage.getItem(CREATOR_FLAG_PREFIX + initialRoomId) === 'true' ||
        Boolean(matchedDoc));
    const hasCreatorKey =
      isStoredCreator &&
      Boolean(localStorage.getItem(CREATOR_KEY_PREFIX + initialRoomId));
    return {
      initialDoc: new Y.Doc(),
      initialRoomId,
      initialReadOnly,
      initialViewState: isStoredCreator && hasCreatorKey ? 'RESTORING' : 'LOCKED',
      initialIsCreator: isStoredCreator,
      initialHostDocs: savedDocs,
      initialActiveDocId: isStoredCreator && matchedDoc ? matchedDoc.id : null,
      needsInitialPersist: false,
    };
  }

  const localDocs = savedDocs
    .filter((d) => d.type === 'LOCAL')
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  const savedLocalId = localStorage.getItem(ACTIVE_LOCAL_DOC_KEY);
  const resumedDoc =
    (savedLocalId && localDocs.find((d) => d.id === savedLocalId)) ||
    localDocs[0] ||
    null;

  if (resumedDoc) {
    const yDoc = new Y.Doc();
    loadDraftStateIntoDoc(resumedDoc.id, yDoc);
    return {
      initialDoc: yDoc,
      initialRoomId: null,
      initialReadOnly,
      initialViewState: 'LOCAL',
      initialIsCreator: true,
      initialHostDocs: savedDocs,
      initialActiveDocId: resumedDoc.id,
      needsInitialPersist: false,
    };
  }

  const now = Date.now();
  const firstDraftId = crypto.randomUUID();
  const firstDraft = {
    id: firstDraftId,
    type: 'LOCAL',
    roomId: null,
    title: 'Văn bản không tiêu đề',
    preview: '',
    createdAt: now,
    updatedAt: now,
  };
  return {
    initialDoc: new Y.Doc(),
    initialRoomId: null,
    initialReadOnly,
    initialViewState: 'LOCAL',
    initialIsCreator: true,
    initialHostDocs: [firstDraft, ...savedDocs],
    initialActiveDocId: firstDraftId,
    needsInitialPersist: true,
  };
}

async function encryptData(uint8Array, aesKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    uint8Array
  );
  const blob = new Uint8Array(iv.length + ciphertext.byteLength);
  blob.set(iv, 0);
  blob.set(new Uint8Array(ciphertext), iv.length);
  return blob;
}

async function decryptData(blob, aesKey) {
  const data = blob instanceof Uint8Array ? blob : new Uint8Array(blob);
  const iv = data.slice(0, 12);
  const ciphertext = data.slice(12);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext
  );
  return new Uint8Array(decrypted);
}

// Chuyển đổi cấu trúc JSON của TipTap sang Markdown giữ nguyên định dạng
function serializeToMarkdown(node) {
  if (!node) return '';

  if (node.type === 'text') {
    let text = node.text || '';
    if (node.marks && node.marks.length > 0) {
      const hasCode = node.marks.some((m) => m.type === 'code');
      if (hasCode) text = `\`${text}\``;
      for (const mark of node.marks) {
        if (mark.type === 'bold') text = `**${text}**`;
        else if (mark.type === 'italic') text = `*${text}*`;
        else if (mark.type === 'strike') text = `~~${text}~~`;
        else if (mark.type === 'underline') text = `<u>${text}</u>`;
      }
    }
    return text;
  }

  if (node.type === 'hardBreak') return '  \n';
  if (node.type === 'image') {
    const alt = node.attrs?.alt || 'image';
    const src = node.attrs?.src || '';
    return src ? `![${alt}](${src})` : '';
  }

  const children = node.content || [];

  switch (node.type) {
    case 'doc':
      return children.map(serializeToMarkdown).join('\n\n').trim();
    case 'paragraph':
      return children.map(serializeToMarkdown).join('');
    case 'heading': {
      const level = node.attrs?.level || 1;
      return `${'#'.repeat(level)} ${children.map(serializeToMarkdown).join('')}`;
    }
    case 'blockquote': {
      const inner = children.map(serializeToMarkdown).join('\n\n');
      return inner
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    }
    case 'codeBlock': {
      const lang = node.attrs?.language || '';
      const rawCode = children.map((c) => c.text || '').join('');
      return `\`\`\`${lang}\n${rawCode}\n\`\`\``;
    }
    case 'bulletList':
      return children.map((item) => `- ${serializeToMarkdown(item)}`).join('\n');
    case 'orderedList':
      return children
        .map((item, idx) => `${(node.attrs?.start || 1) + idx}. ${serializeToMarkdown(item)}`)
        .join('\n');
    case 'listItem':
      return children.map(serializeToMarkdown).join('\n  ');
    case 'horizontalRule':
      return '---';
    default:
      return children.map(serializeToMarkdown).join('');
  }
}

const COLORS = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#d97706'];
const getRandomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

const TEXT_COLORS = [
  { label: 'Đen (Mặc định)', value: '#1f2937' },
  { label: 'Xám', value: '#6b7280' },
  { label: 'Đỏ', value: '#dc2626' },
  { label: 'Cam', value: '#ea580c' },
  { label: 'Vàng đậm', value: '#d97706' },
  { label: 'Xanh lá', value: '#16a34a' },
  { label: 'Xanh ngọc', value: '#0891b2' },
  { label: 'Xanh dương', value: '#2563eb' },
  { label: 'Tím', value: '#7c3aed' },
  { label: 'Hồng', value: '#db2777' },
];

const FONT_SIZES = [
  { label: '12px', value: '12px' },
  { label: '14px', value: '14px' },
  { label: '16px', value: '16px' },
  { label: '18px', value: '18px' },
  { label: '20px', value: '20px' },
  { label: '24px', value: '24px' },
  { label: '28px', value: '28px' },
  { label: '32px', value: '32px' },
  { label: '36px', value: '36px' },
  { label: '48px', value: '48px' },
];

const FONT_FAMILIES = [
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Times New Roman', value: 'Times New Roman, Times, serif' },
  { label: 'Comic Sans MS', value: 'Comic Sans MS, Comic Sans, cursive' },
  { label: 'Courier New', value: 'Courier New, Courier, monospace' },
  { label: 'Georgia', value: 'Georgia, serif' },
];

const BULLET_TYPES = [
  { marker: '-', label: 'Gạch ngang', preview: '- Văn bản' },
  { marker: '+', label: 'Dấu cộng', preview: '+ Văn bản' },
  { marker: '*', label: 'Dấu sao', preview: '* Văn bản' },
  { marker: '•', label: 'Chấm tròn', preview: '• Văn bản' },
  { marker: '◦', label: 'Tròn rỗng', preview: '◦ Văn bản' },
  { marker: '▪', label: 'Hình vuông', preview: '▪ Văn bản' },
  { marker: '→', label: 'Mũi tên', preview: '→ Văn bản' },
  { marker: '1.', label: 'Số thứ tự', preview: '1. 2. 3.' },
  { marker: 'a.', label: 'Chữ thường', preview: 'a. b. c.' },
  { marker: 'A.', label: 'Chữ in hoa', preview: 'A. B. C.' },
  { marker: 'I.', label: 'Số La Mã', preview: 'I. II. III.' },
];

// ==========================================
// 2. THANH CÔNG CỤ SOẠN THẢO (Rich Text Toolbar)
// ==========================================
function EditorToolbar({
  editor,
  onShowToast,
  isReadOnly,
  isEnforcedByOwner,
  onToggleReadOnly,
  isCreator,
  isShared,
  isLockedForViewers,
  onToggleLockForViewers,
  isSearchOpen,
  onToggleSearch,
}) {
  const [isColorOpen, setIsColorOpen] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [isBulletOpen, setIsBulletOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const savedPosRef = useRef(null);
  const fileInputRef = useRef(null);

  if (!editor) return null;

  // Trường hợp 1: Người xem bị Chủ phòng khóa cứng quyền sửa
  if (isEnforcedByOwner) {
    return (
      <div className="flex items-center justify-between p-2.5 px-4 border-b border-amber-200/80 bg-amber-50/80 text-amber-900 rounded-t-2xl text-xs transition-all">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span className="font-semibold text-amber-900">Chế độ chỉ đọc</span>
          <span className="text-amber-700 hidden sm:inline">— Chủ sở hữu đã khóa chỉnh sửa đối với người xem.</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSearch}
            className={`px-2.5 py-1 rounded-md border font-medium flex items-center gap-1 transition-all ${
              isSearchOpen
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-amber-100/60 text-amber-900 border-amber-300'
            }`}
            title="Tìm kiếm trong văn bản (Ctrl+F)"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm kiếm</span>
          </button>
          <span className="text-[11px] font-semibold bg-amber-200/80 text-amber-800 px-2.5 py-1 rounded-md flex items-center gap-1 shadow-xs">
            <Lock className="w-3 h-3 text-amber-700" /> Chỉ xem (View-only)
          </span>
        </div>
      </div>
    );
  }

  // Trường hợp 2: Chế độ tự khóa bàn phím cá nhân
  if (isReadOnly) {
    return (
      <div className="flex items-center justify-between p-2.5 px-4 border-b border-amber-200/80 bg-amber-50/80 text-amber-900 rounded-t-2xl text-xs transition-all">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span className="font-semibold text-amber-900">Chế độ chỉ đọc</span>
          <span className="text-amber-700 hidden sm:inline">— Bàn phím đã khóa để tránh vô tình chỉnh sửa.</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSearch}
            className={`px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition-all ${
              isSearchOpen
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-amber-100/60 text-amber-900 border-amber-300'
            }`}
            title="Tìm kiếm trong văn bản (Ctrl+F)"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm kiếm</span>
          </button>
          <button
            type="button"
            onClick={onToggleReadOnly}
            className="px-3 py-1.5 bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300 rounded-lg font-medium shadow-xs transition-all flex items-center gap-1.5"
            title="Bật lại chế độ chỉnh sửa"
          >
            <Edit3 className="w-3.5 h-3.5 text-amber-700" />
            <span>Bật chỉnh sửa</span>
          </button>
        </div>
      </div>
    );
  }

  const currentColor = editor.getAttributes('textColor').color || '#1f2937';
  const currentFontSize = editor.getAttributes('fontSize').size || '';
  const currentFontFamily = editor.getAttributes('fontFamily').family || '';
  const isImageActive = editor.isActive('image');
  const currentImageAttrs = editor.getAttributes('image');

  // Kiểm tra dòng hiện tại đang dùng loại gạch đầu dòng nào
  const currentLineText =
    editor.state.selection.$from.parent.type.name === 'paragraph'
      ? editor.state.selection.$from.parent.textContent
      : '';
  const currentBulletMatch =
    currentLineText.match(BULLET_FULL_REGEX) ||
    currentLineText.match(BULLET_EMPTY_REGEX);
  const activeBulletMarker = currentBulletMatch ? currentBulletMatch[2] : null;

  const insertImageAtSavedPos = (src, alt = 'Hình ảnh') => {
    if (!src) return;
    const pos = savedPosRef.current ?? editor.state.selection.from;
    editor
      .chain()
      .focus()
      .insertContentAt(pos, {
        type: 'image',
        attrs: { src, alt, width: '50%', align: 'center' },
      })
      .run();
    setIsImageOpen(false);
    setImageUrl('');
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processImageFile(file);
      insertImageAtSavedPos(dataUrl, file.name);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Không thể tải hình ảnh', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleUrlSubmit = (e) => {
    e.preventDefault();
    if (!imageUrl.trim()) return;
    insertImageAtSavedPos(imageUrl.trim());
  };

  return (
    <div className="flex flex-wrap items-center gap-1 p-2 border-b border-gray-200 bg-gray-50/80 text-gray-700 rounded-t-2xl">
      <button
        type="button"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        className="p-1.5 rounded-lg hover:bg-white hover:shadow-xs disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
        title="Hoàn tác (Ctrl+Z)"
      >
        <Undo className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        className="p-1.5 rounded-lg hover:bg-white hover:shadow-xs disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
        title="Làm lại (Ctrl+Y)"
      >
        <Redo className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('bold') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="In đậm (Ctrl+B)"
      >
        <Bold className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('italic') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="In nghiêng (Ctrl+I)"
      >
        <Italic className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('underline') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Gạch chân (Ctrl+U)"
      >
        <UnderlineIcon className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('strike') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Gạch ngang"
      >
        <Strikethrough className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      {/* Chọn phông chữ (Font Family - 5 phông chữ phổ biến) */}
      <div className="flex items-center bg-white border border-gray-200 rounded-lg px-2 py-1 shadow-2xs hover:border-gray-300 transition-colors">
        <select
          value={currentFontFamily}
          onChange={(e) => {
            const family = e.target.value;
            if (!family) {
              editor.chain().focus().unsetFontFamily().run();
            } else {
              editor.chain().focus().setFontFamily(family).run();
            }
          }}
          className="text-xs font-medium text-gray-700 bg-transparent focus:outline-hidden cursor-pointer pr-1 max-w-[130px]"
          title="Phông chữ"
        >
          <option value="">Phông mặc định</option>
          {FONT_FAMILIES.map((ff) => (
            <option key={ff.value} value={ff.value} style={{ fontFamily: ff.value }}>
              {ff.label}
            </option>
          ))}
        </select>
      </div>

      {/* Chọn cỡ chữ (Font Size) */}
      <div className="flex items-center bg-white border border-gray-200 rounded-lg px-2 py-1 shadow-2xs hover:border-gray-300 transition-colors">
        <Type className="w-3.5 h-3.5 text-gray-500 mr-1.5 shrink-0" />
        <select
          value={currentFontSize}
          onChange={(e) => {
            const size = e.target.value;
            if (!size) {
              editor.chain().focus().unsetFontSize().run();
            } else {
              editor.chain().focus().setFontSize(size).run();
            }
          }}
          className="text-xs font-medium text-gray-700 bg-transparent focus:outline-hidden cursor-pointer pr-1"
          title="Cỡ chữ"
        >
          <option value="">Mặc định</option>
          {FONT_SIZES.map((fs) => (
            <option key={fs.value} value={fs.value}>
              {fs.label}
            </option>
          ))}
        </select>
      </div>

      {/* Chọn màu chữ (Text Color) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsColorOpen(!isColorOpen)}
          className="p-1.5 rounded-lg hover:bg-white hover:shadow-xs transition-all flex flex-col items-center justify-center gap-0.5"
          title="Đổi màu chữ"
        >
          <Palette className="w-4 h-4" style={{ color: currentColor }} />
          <span
            className="w-4 h-1 rounded-full"
            style={{ backgroundColor: currentColor }}
          />
        </button>

        {isColorOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsColorOpen(false)} />
            <div className="absolute left-0 mt-2 p-3 bg-white rounded-xl shadow-lg border border-gray-200 z-30 w-52 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  Màu chữ
                </span>
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().unsetTextColor().run();
                    setIsColorOpen(false);
                  }}
                  className="text-xs text-gray-500 hover:text-blue-600 flex items-center gap-1 transition-colors"
                  title="Đặt lại màu mặc định"
                >
                  <RotateCcw className="w-3 h-3" />
                  Mặc định
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2 mb-3">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => {
                      editor.chain().focus().setTextColor(c.value).run();
                      setIsColorOpen(false);
                    }}
                    className={`w-7 h-7 rounded-full border transition-transform hover:scale-110 flex items-center justify-center ${
                      currentColor.toLowerCase() === c.value.toLowerCase()
                        ? 'ring-2 ring-offset-1 ring-blue-500 border-white'
                        : 'border-gray-200'
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                <label className="text-xs text-gray-600 font-medium">Tùy chỉnh:</label>
                <input
                  type="color"
                  value={currentColor}
                  onChange={(e) => {
                    editor.chain().focus().setTextColor(e.target.value).run();
                  }}
                  className="w-8 h-6 p-0 border-0 rounded cursor-pointer bg-transparent"
                  title="Chọn màu tùy ý"
                />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('heading', { level: 1 }) ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Tiêu đề lớn (H1)"
      >
        <Heading1 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('heading', { level: 2 }) ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Tiêu đề vừa (H2)"
      >
        <Heading2 className="w-4 h-4" />
      </button>

      {/* Menu chọn loại Danh sách gạch đầu dòng */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsBulletOpen(!isBulletOpen)}
          className={`px-2 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
            isBulletOpen || activeBulletMarker
              ? 'bg-blue-600 text-white shadow-xs'
              : 'hover:bg-white hover:shadow-xs'
          }`}
          title="Danh sách gạch đầu dòng (chọn kiểu -, 1., +, •...)"
        >
          <List className="w-4 h-4" />
          {activeBulletMarker && (
            <span className="text-[11px] font-mono font-bold px-1 rounded bg-white/20">
              {activeBulletMarker}
            </span>
          )}
          <ChevronDown className="w-3 h-3 opacity-80" />
        </button>

        {isBulletOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsBulletOpen(false)} />
            <div className="absolute left-0 mt-2 p-3 bg-white rounded-xl shadow-lg border border-gray-200 z-30 w-64 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  Chọn kiểu gạch đầu dòng
                </span>
                {activeBulletMarker && (
                  <button
                    type="button"
                    onClick={() => {
                      editor.chain().focus().unsetSmartBullet().run();
                      setIsBulletOpen(false);
                    }}
                    className="text-xs text-red-600 hover:underline font-medium"
                  >
                    Bỏ gạch
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
                {BULLET_TYPES.map((b) => {
                  const isSelected = activeBulletMarker === b.marker;
                  return (
                    <button
                      key={b.marker}
                      type="button"
                      onClick={() => {
                        editor.chain().focus().setSmartBullet(b.marker).run();
                        setIsBulletOpen(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between border transition-all ${
                        isSelected
                          ? 'bg-blue-50 border-blue-500 text-blue-700 font-semibold'
                          : 'bg-gray-50/70 hover:bg-blue-50/50 border-gray-200 text-gray-700'
                      }`}
                    >
                      <span className="font-mono font-bold text-blue-600 w-6">
                        {b.marker}
                      </span>
                      <span className="truncate text-[11px] text-gray-600 flex-1">
                        {b.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-gray-400 mt-2.5 pt-2 border-t border-gray-100 leading-snug">
                Mẹo: Nhấn <strong>Tab</strong> hoặc <strong>Space</strong> ở gạch đầu dòng đầu tiên để chỉnh khoảng trống. Nhấn <strong>Enter</strong> để tự động căn thẳng hàng xuống dòng mới.
              </p>
            </div>
          </>
        )}
      </div>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('blockquote') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Trích dẫn"
      >
        <Quote className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('codeBlock') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Khối mã (Code block)"
      >
        <Code className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      {/* Chèn hình ảnh vào vị trí con trỏ */}
      <div className="relative">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => {
            savedPosRef.current = editor.state.selection.from;
            setIsImageOpen(!isImageOpen);
          }}
          className={`p-1.5 rounded-lg transition-all flex items-center gap-1 text-xs font-medium ${
            isImageOpen || isImageActive
              ? 'bg-blue-600 text-white shadow-xs'
              : 'hover:bg-white hover:shadow-xs'
          }`}
          title="Chèn hình ảnh vào vị trí con trỏ"
        >
          <ImageIcon className="w-4 h-4" />
          <span className="hidden sm:inline">Chèn ảnh</span>
        </button>

        {isImageOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsImageOpen(false)} />
            <div className="absolute left-0 mt-2 p-3.5 bg-white rounded-xl shadow-lg border border-gray-200 z-30 w-72 animate-in fade-in zoom-in-95 duration-100">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2.5">
                Chèn ảnh vào vị trí con trỏ
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 mb-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 border border-blue-200 transition-colors"
              >
                <Upload className="w-4 h-4" />
                Tải ảnh từ máy tính
              </button>

              <form onSubmit={handleUrlSubmit} className="space-y-2">
                <label className="block text-xs text-gray-600 font-medium">
                  Hoặc dán đường dẫn (URL) ảnh:
                </label>
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <LinkIcon className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-hidden"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!imageUrl.trim()}
                    className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-xs font-medium disabled:opacity-40 transition-colors shrink-0"
                  >
                    Chèn
                  </button>
                </div>
              </form>

              <p className="text-[11px] text-gray-400 mt-2.5 leading-snug">
                Mẹo: Bạn có thể kéo thả file ảnh hoặc dán (Ctrl+V) trực tiếp vào vị trí bất kỳ, hoặc kéo ảnh đã chèn để đổi vị trí.
              </p>
            </div>
          </>
        )}
      </div>

      {/* Thanh điều chỉnh vị trí (căn lề) & kích thước khi đang chọn một hình ảnh */}
      {isImageActive && (
        <div className="flex items-center gap-1 ml-1 pl-2 border-l border-blue-200 bg-blue-50/70 px-2 py-0.5 rounded-lg">
          <span className="text-[11px] font-semibold text-blue-700 mr-1 hidden md:inline">
            Ảnh:
          </span>
          <button
            type="button"
            onClick={() => editor.chain().focus().updateImage({ align: 'left' }).run()}
            className={`p-1 rounded transition-colors ${
              currentImageAttrs.align === 'left'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-white'
            }`}
            title="Căn trái"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().updateImage({ align: 'center' }).run()
            }
            className={`p-1 rounded transition-colors ${
              (currentImageAttrs.align || 'center') === 'center'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-white'
            }`}
            title="Căn giữa"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().updateImage({ align: 'right' }).run()
            }
            className={`p-1 rounded transition-colors ${
              currentImageAttrs.align === 'right'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-white'
            }`}
            title="Căn phải"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-4 bg-blue-200 mx-0.5" />

          {['25%', '50%', '75%', '100%'].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => editor.chain().focus().updateImage({ width: w }).run()}
              className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                (currentImageAttrs.width || '50%') === w
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-white'
              }`}
              title={`Kích thước ${w}`}
            >
              {w}
            </button>
          ))}

          <button
            type="button"
            onClick={() => editor.chain().focus().deleteSelection().run()}
            className="p-1 rounded text-red-600 hover:bg-red-50 transition-colors ml-0.5"
            title="Xóa ảnh"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Các nút điều khiển Tìm kiếm, quyền & Chỉ đọc ở góc phải */}
      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSearch}
          className={`px-2.5 py-1 text-xs font-medium border rounded-lg shadow-xs transition-all flex items-center gap-1.5 ${
            isSearchOpen
              ? 'bg-blue-600 text-white border-blue-600'
              : 'text-gray-600 bg-white hover:bg-gray-100 hover:text-gray-900 border-gray-200'
          }`}
          title="Tìm kiếm & Thay thế chuẩn hóa dấu tiếng Việt (Ctrl+F)"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tìm & Thay thế</span>
        </button>

        {/* Nút phân quyền dành riêng cho Chủ phòng khi ở chế độ SHARED */}
        {isShared && isCreator && (
          <button
            type="button"
            onClick={onToggleLockForViewers}
            className={`px-2.5 py-1 text-xs rounded-lg border shadow-xs transition-all flex items-center gap-1.5 ${
              isLockedForViewers
                ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300 font-semibold'
                : 'bg-white hover:bg-gray-100 text-gray-700 border-gray-200 font-medium'
            }`}
            title={
              isLockedForViewers
                ? 'Đang khóa: Người truy cập qua link chỉ có quyền đọc. Bấm để mở quyền sửa.'
                : 'Mọi người đều có thể cùng sửa. Bấm để khóa quyền sửa của người xem (chuyển sang chỉ đọc).'
            }
          >
            {isLockedForViewers ? (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-700" />
                <span>Đang khóa người xem</span>
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5 text-green-600" />
                <span className="hidden sm:inline">Khóa người xem</span>
                <span className="sm:hidden">Khóa</span>
              </>
            )}
          </button>
        )}

        {/* Nút tự khóa bàn phím cá nhân */}
        <button
          type="button"
          onClick={onToggleReadOnly}
          className="px-2.5 py-1 text-xs font-medium text-gray-600 bg-white hover:bg-gray-100 hover:text-gray-900 border border-gray-200 rounded-lg shadow-xs transition-all flex items-center gap-1.5"
          title="Khóa bàn phím cá nhân, chuyển sang chế độ chỉ đọc"
        >
          <Eye className="w-3.5 h-3.5 text-gray-500" />
          <span className="hidden sm:inline">Chỉ đọc</span>
        </button>
      </div>
    </div>
  );
}

// Thanh Tìm kiếm & Thay thế (Hỗ trợ chuẩn hóa vị trí dấu thanh tiếng Việt: Hóa <-> Hoá, Thủy <-> Thuỷ...)
function SearchReplaceBar({ editor, isOpen, onClose, isReadOnly, onShowToast }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [matches, setMatches] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchInputRef = useRef(null);

  // Tự động focus vào ô tìm kiếm khi mở thanh tìm kiếm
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

  // Tính toán danh sách kết quả khớp và cập nhật highlight trong trình soạn thảo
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

  // Cập nhật tìm kiếm khi từ khóa hoặc tùy chọn phân biệt hoa/thường thay đổi
  useEffect(() => {
    if (!isOpen) return;
    recomputeMatches(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, caseSensitive, isOpen]);

  // Lắng nghe thay đổi nội dung tài liệu để cập nhật vị trí tìm kiếm theo thời gian thực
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

  // Cuộn tới vị trí kết quả được chọn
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

  // Thay thế kết quả hiện tại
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

  // Thay thế toàn bộ kết quả
  const handleReplaceAll = () => {
    if (!editor || isReadOnly || matches.length === 0) return;
    const { state, view } = editor;
    const tr = state.tr;
    const count = matches.length;

    // Duyệt ngược từ cuối lên đầu để không làm lệch chỉ số vị trí các kết quả phía trước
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
      {/* Cụm Tìm kiếm */}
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

      {/* Cụm Thay thế (Ẩn khi ở chế độ Chỉ đọc) */}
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

// ==========================================
// 3. TOAST, MODAL & SCREENS
// ==========================================
function Toast({ message, type = 'info', onClose }) {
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

function ShareModal({ isOpen, onClose, onConfirm }) {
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
          <p className="text-blue-100 text-sm mt-1">Dữ liệu sẽ được mã hóa đầu cuối (E2EE) trước khi rời khỏi thiết bị này.</p>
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

function JoinRoomModal({ isOpen, onClose, onJoin }) {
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
          <p className="text-gray-300 text-sm mt-1">Nhập mã phòng và mật khẩu giải mã để kết nối.</p>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mã phòng (Room ID)</label>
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
              <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu giải mã</label>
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

function UnlockScreen({ roomId, onUnlock, onCancel }) {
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
          Bạn đang truy cập tài liệu <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700 font-semibold">{roomId}</span>. Vui lòng nhập mật khẩu từ người tạo để giải mã E2EE.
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

// Danh sách bản nháp & trang văn bản đã tạo của Host (Slide-over Drawer)
function HostDocumentsDrawer({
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
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      {/* Left Slide-over Panel */}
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

// ==========================================
// 3C. KHUNG CHAT PHÒNG MÃ HÓA E2EE (RoomChatPanel)
// ==========================================
function RoomChatPanel({ isOpen, onClose, messages, currentClientId, onSendMessage }) {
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
      {/* Nền mờ chỉ hiển thị trên màn hình nhỏ (< md) */}
      <div
        className="fixed inset-0 bg-black/25 z-30 md:hidden"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 right-0 z-40 w-[88vw] max-w-sm md:static md:z-auto md:w-80 lg:w-96 md:max-w-none h-full bg-white border-l border-gray-200 shadow-2xl md:shadow-none flex flex-col shrink-0 overflow-hidden">
        {/* Header khung chat */}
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

        {/* Danh sách tin nhắn */}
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
              const isMine = msg.senderId === currentClientId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    {!isMine && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: msg.senderColor || '#2563eb' }}
                      />
                    )}
                    <span className="text-[11px] font-medium text-gray-500">
                      {isMine ? 'Bạn' : msg.senderName || 'Thành viên'}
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

        {/* Ô nhập tin nhắn */}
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
            className="flex-1 px-3.5 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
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

// ==========================================
// 4. KHÔNG GIAN LÀM VIỆC CHÍNH (Workspace)
// ==========================================
function Workspace({
  doc,
  viewState,
  roomId,
  aesKey,
  isCreator,
  hostDocsCount = 0,
  onOpenDocsDrawer,
  onCreateNewDoc,
  onShareRequest,
  onJoinRequest,
  onStopShare,
  onShowToast,
  initialReadOnly = false,
}) {
  const [provider, setProvider] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isRoomIdCopied, setIsRoomIdCopied] = useState(false);
  const [decryptError, setDecryptError] = useState(false);
  const decryptErrorRef = useRef(decryptError);
  decryptErrorRef.current = decryptError;

  const [syncStatus, setSyncStatus] = useState(
    viewState === 'LOCAL' ? 'Lưu cục bộ (Ngoại tuyến)' : 'Đang thiết lập mạng...'
  );
  const [title, setTitle] = useState('Văn bản không tiêu đề');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const isChatOpenRef = useRef(false);
  isChatOpenRef.current = isChatOpen;
  const [isLocalReadOnly, setIsLocalReadOnly] = useState(() => initialReadOnly);
  const [isLockedForViewers, setIsLockedForViewers] = useState(false);

  // Phím tắt Ctrl+F / Cmd+F mở thanh Tìm kiếm & Thay thế
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Sinh ngẫu nhiên tên và màu con trỏ người dùng
  const [currentUser, setCurrentUser] = useState(() => {
    const randomColor = getRandomColor();
    const randomNum = Math.floor(100 + Math.random() * 900);
    return {
      name: `Thành viên #${randomNum}`,
      color: randomColor,
    };
  });

  const hasPushedInitial = useRef(false);
  const sharedArrayRef = useRef(null);
  const roomMetaRef = useRef(null);
  const networkDocRef = useRef(null);

  // Reset cờ đẩy dữ liệu ban đầu khi chuyển sang tài liệu/phòng khác
  useEffect(() => {
    hasPushedInitial.current = false;
  }, [roomId, doc]);

  // Đồng bộ cấu hình quyền (chủ phòng khóa người xem) qua doc.getMap('docConfig')
  useEffect(() => {
    const docConfig = doc.getMap('docConfig');
    const syncLockState = () => {
      const val = docConfig.get('lockedForViewers');
      if (typeof val === 'boolean') {
        setIsLockedForViewers(val);
      } else {
        setIsLockedForViewers(false);
      }
    };

    syncLockState();
    docConfig.observe(syncLockState);

    return () => {
      docConfig.unobserve(syncLockState);
    };
  }, [doc]);

  // Đồng bộ tin nhắn Chat phòng mã hóa E2EE qua doc.getArray('room-chat')
  useEffect(() => {
    const yChat = doc.getArray('room-chat');
    setChatMessages(yChat.toArray());
    setUnreadChatCount(0);

    const handleChatObserve = (event) => {
      const list = yChat.toArray();
      setChatMessages(list);
      if (!event.transaction.local && !isChatOpenRef.current) {
        let added = 0;
        for (const op of event.changes.delta) {
          if (op.insert) added += op.insert.length;
        }
        if (added > 0) {
          setUnreadChatCount((prev) => prev + added);
        }
      }
    };

    yChat.observe(handleChatObserve);
    return () => {
      yChat.unobserve(handleChatObserve);
    };
  }, [doc]);

  const handleSendChatMessage = useCallback(
    (text) => {
      const trimmed = text.trim();
      if (!trimmed || viewState !== 'SHARED' || decryptErrorRef.current) return;
      const yChat = doc.getArray('room-chat');
      const msg = {
        id: crypto.randomUUID(),
        senderId: doc.clientID,
        senderName: currentUser.name,
        senderColor: currentUser.color,
        text: trimmed,
        timestamp: Date.now(),
      };
      doc.transact(() => {
        yChat.push([msg]);
      }, 'chat-message');
    },
    [doc, viewState, currentUser]
  );

  // Người xem bị ép chỉ đọc nếu chủ phòng bật khóa
  const isEnforcedByOwner = !isCreator && viewState === 'SHARED' && isLockedForViewers;
  const effectiveReadOnly = isEnforcedByOwner || isLocalReadOnly;

  // Cấu hình extensions cho TipTap
  const activeProvider = viewState === 'SHARED' ? provider : null;
  const extensions = [
    StarterKit.configure({
      history: false,
      bulletList: false,
      orderedList: false,
      listItem: false,
    }),
    Underline,
    TextColor,
    FontSize,
    FontFamily,
    CustomImage,
    SmartBullet,
    SearchHighlight,
    Collaboration.configure({ document: doc }),
    ...(activeProvider
      ? [
          CollaborationCursor.configure({
            provider: activeProvider,
            user: currentUser,
          }),
        ]
      : []),
  ];

  const editor = useEditor(
    {
      editable: !effectiveReadOnly,
      extensions,
      editorProps: {
        attributes: {
          class: 'prose max-w-none focus:outline-hidden min-h-[480px] p-6 text-gray-800 leading-relaxed tiptap',
        },
        handleDrop: (view, event, _slice, moved) => {
          if (!view.editable) return false;
          if (!moved && event.dataTransfer && event.dataTransfer.files?.length > 0) {
            const imageFiles = Array.from(event.dataTransfer.files).filter((f) =>
              f.type.startsWith('image/')
            );
            if (imageFiles.length > 0) {
              event.preventDefault();
              const coords = view.posAtCoords({
                left: event.clientX,
                top: event.clientY,
              });
              const insertPos = coords ? coords.pos : view.state.selection.from;
              imageFiles.forEach(async (file) => {
                try {
                  const dataUrl = await processImageFile(file);
                  const { schema } = view.state;
                  const node = schema.nodes.image.create({
                    src: dataUrl,
                    alt: file.name,
                    width: '50%',
                    align: 'center',
                  });
                  const tr = view.state.tr.insert(insertPos, node);
                  view.dispatch(tr);
                } catch (err) {
                  console.error('Lỗi chèn ảnh kéo thả:', err);
                }
              });
              return true;
            }
          }
          return false;
        },
        handlePaste: (view, event) => {
          if (!view.editable) return false;
          const files = event.clipboardData?.files;
          if (files && files.length > 0) {
            const imageFiles = Array.from(files).filter((f) =>
              f.type.startsWith('image/')
            );
            if (imageFiles.length > 0) {
              event.preventDefault();
              imageFiles.forEach(async (file) => {
                try {
                  const dataUrl = await processImageFile(file);
                  const { schema } = view.state;
                  const node = schema.nodes.image.create({
                    src: dataUrl,
                    alt: file.name || 'Ảnh dán',
                    width: '50%',
                    align: 'center',
                  });
                  const tr = view.state.tr.replaceSelectionWith(node);
                  view.dispatch(tr);
                } catch (err) {
                  console.error('Lỗi dán ảnh từ clipboard:', err);
                }
              });
              return true;
            }
          }
          return false;
        },
      },
    },
    [activeProvider, doc]
  );

  // Cập nhật trạng thái editable khi effectiveReadOnly thay đổi
  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.setEditable(!effectiveReadOnly);
    }
  }, [editor, effectiveReadOnly]);

  // Chủ phòng bật / tắt khóa quyền sửa của người xem
  const handleToggleLockForViewers = () => {
    if (!isCreator) return;
    const docConfig = doc.getMap('docConfig');
    const nextVal = !isLockedForViewers;
    doc.transact(() => {
      docConfig.set('lockedForViewers', nextVal);
    });
  };

  // Tự khóa / mở bàn phím cá nhân
  const toggleLocalReadOnly = () => {
    if (isEnforcedByOwner) return; // Nếu bị chủ phòng khóa thì người xem không thể tự mở
    setIsLocalReadOnly((prev) => {
      const next = !prev;
      const url = new URL(window.location);
      if (next) {
        url.searchParams.set('mode', 'readonly');
      } else {
        url.searchParams.delete('mode');
      }
      window.history.replaceState({}, '', url);
      return next;
    });
  };

  // Tính số từ và ký tự
  const editorText = editor ? editor.getText() : '';
  const charCount = editorText.length;
  const wordCount = editorText.trim() ? editorText.trim().split(/\s+/).length : 0;

  // Đồng bộ tiêu đề văn bản qua doc.getText('title')
  useEffect(() => {
    const yTitle = doc.getText('title');
    const initialTitle = yTitle.toString();
    setTitle(initialTitle || 'Văn bản không tiêu đề');

    const handleTitleObserve = (event) => {
      if (event.transaction.local) return;
      const val = yTitle.toString();
      setTitle(val || 'Văn bản không tiêu đề');
    };
    yTitle.observe(handleTitleObserve);

    return () => {
      yTitle.unobserve(handleTitleObserve);
    };
  }, [doc]);

  // Cập nhật tiêu đề tab trình duyệt theo thời gian thực
  useEffect(() => {
    document.title = title.trim() || 'Văn bản không tiêu đề';
  }, [title]);

  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    const yTitle = doc.getText('title');
    doc.transact(() => {
      yTitle.delete(0, yTitle.length);
      yTitle.insert(0, newTitle);
    });
  };

  // Reset khi quay về LOCAL
  useEffect(() => {
    if (viewState === 'LOCAL') {
      setProvider(null);
      setOnlineUsers([]);
      setDecryptError(false);
      setIsLocalReadOnly(false);
      setIsLockedForViewers(false);
      setIsChatOpen(false);
      setUnreadChatCount(0);
      setSyncStatus('Lưu cục bộ (Ngoại tuyến)');
      hasPushedInitial.current = false;
    }
  }, [viewState]);

  // Luồng mạng E2EE
  useEffect(() => {
    if (viewState !== 'SHARED' || !roomId || !aesKey) return;

    setDecryptError(false);
    const sharedDoc = new Y.Doc();
    sharedDoc.clientID = doc.clientID; // Đồng bộ clientID để CollaborationCursor nhận diện chính xác
    const sharedArray = sharedDoc.getArray('e2ee-updates');
    const roomMeta = sharedDoc.getMap('room-meta');
    let isApplyingRemote = false;
    let isCleanedUp = false;

    const wsServerUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:1234';
    const p = new WebsocketProvider(wsServerUrl, roomId, sharedDoc);
    networkDocRef.current = sharedDoc;
    sharedArrayRef.current = sharedArray;
    roomMetaRef.current = roomMeta;
    setProvider(p);

    p.on('status', (event) => {
      if (event.status === 'connected') setSyncStatus('Đã kết nối E2EE');
      else setSyncStatus('Đang kết nối lại...');
    });

    // Awareness: Quản lý con trỏ và danh sách người dùng online
    const awareness = p.awareness;
    awareness.setLocalStateField('user', currentUser);

    const handleAwarenessChange = () => {
      const states = awareness.getStates();
      const users = [];
      states.forEach((state, clientId) => {
        if (state.user) {
          users.push({ clientId, ...state.user });
        }
      });
      setOnlineUsers(users);
    };
    awareness.on('change', handleAwarenessChange);
    handleAwarenessChange();

    // Lắng nghe sự kiện chủ phòng đóng phòng qua roomMeta
    const handleMetaChange = (event) => {
      if (event.transaction.local || isCleanedUp) return;
      if (roomMeta.get('closed') === true) {
        if (isCreator) {
          clearCreatorSession(roomId, true);
        }
        onShowToast(
          `Chủ phòng đã huỷ chia sẻ phòng "${roomId}". Bạn đã được chuyển về phòng trống.`,
          'warning'
        );
        onStopShare(true, isCreator ? roomId : null);
      }
    };
    roomMeta.observe(handleMetaChange);

    // Cơ chế nén lịch sử (Compaction)
    let isCompacting = false;
    const compactHistory = async () => {
      if (isCompacting || sharedArray.length < 50) return;
      isCompacting = true;
      try {
        const fullSnapshot = Y.encodeStateAsUpdate(doc);
        const encryptedSnapshot = await encryptData(fullSnapshot, aesKey);

        sharedDoc.transact(() => {
          sharedArray.delete(0, sharedArray.length);
          sharedArray.push([encryptedSnapshot]);
        });
      } catch (err) {
        console.error('Lỗi nén lịch sử tài liệu:', err);
      } finally {
        isCompacting = false;
      }
    };

    // 1. TẢI VỀ & GIẢI MÃ KHI ĐỒNG BỘ LẦN ĐẦU
    p.on('sync', async (isSynced) => {
      if (!isSynced || isCleanedUp) return;

      if (roomMeta.get('closed') === true) {
        if (isCreator) {
          clearCreatorSession(roomId, true);
        }
        onShowToast(`Phòng "${roomId}" đã kết thúc phiên chia sẻ.`, 'warning');
        onStopShare(true, isCreator ? roomId : null);
        return;
      }

      const allEncrypted = sharedArray.toArray();
      if (allEncrypted.length > 0) {
        try {
          const decryptedUpdates = await Promise.all(
            allEncrypted.map((blob) => decryptData(blob, aesKey))
          );
          if (isCleanedUp) return;
          const merged = Y.mergeUpdates(decryptedUpdates);
          isApplyingRemote = true;
          try {
            Y.applyUpdate(doc, merged, 'remote');
          } finally {
            isApplyingRemote = false;
          }
          if (isCreator) {
            hasPushedInitial.current = true;
          }
        } catch (e) {
          if (isCleanedUp) return;
          console.error('Lỗi giải mã lịch sử ban đầu:', e);
          if (isCreator) {
            clearCreatorSession(roomId, false);
          }
          setDecryptError(true);
          setSyncStatus('Lỗi mật khẩu giải mã!');
        }
      } else if (isCreator && !hasPushedInitial.current) {
        roomMeta.set('closed', false);
        const fullState = Y.encodeStateAsUpdate(doc);
        const encrypted = await encryptData(fullState, aesKey);
        if (isCleanedUp) return;
        sharedArray.push([encrypted]);
        hasPushedInitial.current = true;
      }
    });

    // 2. LẮNG NGHE CẬP NHẬT TỪ MẠNG
    const handleRemoteArrayEvent = async (event) => {
      if (event.transaction.local || isCleanedUp) return;

      for (const op of event.changes.delta) {
        if (op.insert) {
          for (const blob of op.insert) {
            try {
              const decrypted = await decryptData(blob, aesKey);
              if (isCleanedUp) return;
              isApplyingRemote = true;
              Y.applyUpdate(doc, decrypted, 'remote');
            } catch (e) {
              if (isCleanedUp) return;
              console.error('Lỗi giải mã cập nhật từ mạng:', e);
              if (isCreator) {
                clearCreatorSession(roomId, false);
              }
              setDecryptError(true);
            } finally {
              isApplyingRemote = false;
            }
          }
        }
      }
    };
    sharedArray.observe(handleRemoteArrayEvent);

    // 3. LẮNG NGHE THAO TÁC CỤC BỘ & ĐẨY LÊN MẠNG
    const handleLocalUpdate = async (update, origin) => {
      if (origin === 'remote' || isApplyingRemote || decryptErrorRef.current || isCleanedUp) return;

      // Bảo vệ: Nếu là người xem và chủ phòng đang khóa quyền sửa, chặn không gửi update văn bản lên mạng (vẫn cho phép gửi tin nhắn chat)
      const docConfig = doc.getMap('docConfig');
      if (origin !== 'chat-message' && !isCreator && docConfig.get('lockedForViewers')) {
        console.warn('[E2EE Security] Bị chặn: Bạn không có quyền chỉnh sửa khi chủ phòng đã khóa.');
        return;
      }

      try {
        const encrypted = await encryptData(update, aesKey);
        if (isCleanedUp) return;
        sharedArray.push([encrypted]);

        if (sharedArray.length >= 50) {
          compactHistory();
        }
      } catch (e) {
        console.error('Lỗi mã hóa dữ liệu cục bộ:', e);
      }
    };
    doc.on('update', handleLocalUpdate);

    return () => {
      isCleanedUp = true;
      awareness.off('change', handleAwarenessChange);
      roomMeta.unobserve(handleMetaChange);
      sharedArray.unobserve(handleRemoteArrayEvent);
      doc.off('update', handleLocalUpdate);
      p.destroy();
      sharedDoc.destroy();
      setProvider(null);
    };
  }, [viewState, roomId, aesKey, isCreator, doc, currentUser, onStopShare, onShowToast]);

  // Xử lý ngắt kết nối / Hủy chia sẻ
  const isClosingRoomRef = useRef(false);
  const handleDisconnectRoom = () => {
    if (isClosingRoomRef.current) return;

    if (isCreator && !decryptError && networkDocRef.current && sharedArrayRef.current && roomMetaRef.current) {
      if (!window.confirm('Huỷ chia sẻ sẽ ngắt kết nối tất cả mọi người khác khỏi phòng này (bạn vẫn giữ lại bản nháp). Tiếp tục?')) {
        return;
      }
      isClosingRoomRef.current = true;
      networkDocRef.current.transact(() => {
        roomMetaRef.current.set('closed', true);
        sharedArrayRef.current.delete(0, sharedArrayRef.current.length);
      });
      clearCreatorSession(roomId, true);

      setTimeout(() => {
        isClosingRoomRef.current = false;
        onShowToast('Đã huỷ chia sẻ phòng và xóa dữ liệu trên máy chủ.', 'info');
        onStopShare(false);
      }, 350);
    } else {
      if (isCreator) {
        clearCreatorSession(roomId, false);
      }
      onShowToast(`Đã rời khỏi phòng "${roomId}".`, 'info');
      onStopShare(true);
    }
  };

  // Hàm xuất tài liệu
  const handleExport = (format) => {
    setIsExportOpen(false);
    if (!editor) return;

    const currentTitle = title.trim() || 'tai-lieu';
    let content = '';
    let filename = `${currentTitle}.${format}`;
    let mimeType = 'text/plain';

    if (format === 'html') {
      content = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title>${currentTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1f2937; }
    h1 { border-bottom: 2px solid #e5e7eb; padding-bottom: 8px; }
    blockquote { border-left: 4px solid #3b82f6; padding-left: 12px; color: #4b5563; font-style: italic; }
    code { background: #f1f5f9; color: #0f172a; padding: 2px 5px; border-radius: 4px; font-family: monospace; }
    pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 6px; overflow-x: auto; }
    pre code { background: transparent; color: inherit; padding: 0; }
  </style>
</head>
<body>
  <h1>${currentTitle}</h1>
  ${editor.getHTML()}
</body>
</html>`;
      mimeType = 'text/html';
    } else if (format === 'md') {
      const markdownBody = serializeToMarkdown(editor.getJSON());
      content = `# ${currentTitle}\n\n${markdownBody}\n`;
      mimeType = 'text/markdown';
      filename = `${currentTitle}.md`;
    } else {
      content = `${currentTitle}\n\n${editor.getText()}`;
      filename = `${currentTitle}.txt`;
    }

    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = () => {
    const inviteUrl = new URL(window.location.origin + window.location.pathname);
    inviteUrl.searchParams.set('room', roomId);
    inviteUrl.searchParams.set('join', '1');
    if (isLocalReadOnly) {
      inviteUrl.searchParams.set('mode', 'readonly');
    }
    navigator.clipboard.writeText(inviteUrl.toString());
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setIsRoomIdCopied(true);
    setTimeout(() => setIsRoomIdCopied(false), 2000);
  };

  return (
    <div className="h-screen overflow-hidden w-full bg-gray-50 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 relative z-20 shrink-0 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-gray-900 rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs">
            <FileEdit className="w-5 h-5" />
          </div>
          {isCreator && onOpenDocsDrawer && (
            <button
              type="button"
              onClick={onOpenDocsDrawer}
              className="px-2.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-semibold text-xs border border-blue-200 shadow-xs transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              title="Mở danh sách bản nháp & trang văn bản bạn đã tạo"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">Văn bản của tôi</span>
              <span className="bg-blue-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                {hostDocsCount}
              </span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={title}
                onChange={effectiveReadOnly ? undefined : handleTitleChange}
                readOnly={effectiveReadOnly}
                placeholder="Văn bản không tiêu đề"
                className={`text-lg font-bold text-gray-900 leading-tight bg-transparent border-b border-transparent ${
                  effectiveReadOnly ? 'cursor-default' : 'hover:border-gray-300 focus:border-blue-500 focus:outline-hidden'
                } transition-all px-1 py-0.5 rounded w-44 sm:w-64 truncate`}
                title={effectiveReadOnly ? 'Văn bản đang ở chế độ chỉ đọc (khóa tiêu đề)' : 'Nhấp để sửa tiêu đề văn bản (tự động đồng bộ E2EE)'}
              />
              {/* Nút Tạo mới văn bản nhanh đặt ngay bên cạnh tiêu đề */}
              <button
                type="button"
                onClick={() => {
                  if (viewState === 'SHARED' && !isCreator) {
                    if (window.confirm('Tạo văn bản mới sẽ rời khỏi phòng hiện tại. Bạn có muốn tiếp tục?')) {
                      onCreateNewDoc?.();
                    }
                  } else {
                    onCreateNewDoc?.();
                  }
                }}
                className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium text-xs border border-gray-200 shadow-xs transition-all flex items-center gap-1 shrink-0 whitespace-nowrap"
                title="Tạo văn bản mới và tự động lưu vào danh sách"
              >
                <Plus className="w-3.5 h-3.5 text-gray-600 shrink-0" />
                <span className="hidden sm:inline">Tạo mới</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium mt-0.5 px-1">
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

        <div className="flex flex-wrap items-center gap-2">
          {/* Huy hiệu Chủ phòng */}
          {viewState === 'SHARED' && isCreator && (
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-gray-900 text-white shadow-xs whitespace-nowrap shrink-0">
              Chủ phòng
            </span>
          )}

          {/* Trạng thái người dùng online */}
          {viewState === 'SHARED' && (
            <div className="flex items-center gap-2 pr-2 border-r border-gray-200 shrink-0">
              <div className="flex items-center gap-1.5 bg-green-50 text-green-700 px-2.5 py-1 rounded-full text-xs font-semibold border border-green-200 whitespace-nowrap shrink-0">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0"></span>
                <span className="hidden sm:inline">{onlineUsers.length || 1} trực tuyến</span>
                <span className="sm:hidden">{onlineUsers.length || 1}</span>
              </div>

              <div className="flex -space-x-1.5 overflow-hidden shrink-0">
                {onlineUsers.map((u) => (
                  <span
                    key={u.clientId}
                    title={u.name}
                    style={{ backgroundColor: u.color }}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white text-xs font-bold ring-2 ring-white shadow-xs shrink-0"
                  >
                    {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const newName = prompt('Nhập tên hiển thị của bạn:', currentUser.name);
                  if (newName && newName.trim()) {
                    const updated = { ...currentUser, name: newName.trim() };
                    setCurrentUser(updated);
                    if (provider) {
                      provider.awareness.setLocalStateField('user', updated);
                    }
                    if (editor?.commands?.updateUser) {
                      editor.commands.updateUser(updated);
                    }
                  }
                }}
                className="hidden md:flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                title="Bấm để đổi tên hiển thị của bạn"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: currentUser.color }}></span>
                <span className="max-w-[100px] truncate">{currentUser.name}</span>
              </button>
            </div>
          )}

          {/* Menu Xuất file */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsExportOpen(!isExportOpen)}
              className="px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-lg font-medium text-xs sm:text-sm border border-gray-200 shadow-xs transition-all flex items-center gap-1.5 whitespace-nowrap"
              title="Xuất file về máy"
            >
              <Download className="w-4 h-4 text-gray-600 shrink-0" />
              <span className="hidden sm:inline">Xuất</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            </button>

            {isExportOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setIsExportOpen(false)} />
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    Định dạng tải về
                  </div>
                  <button
                    onClick={() => handleExport('md')}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                  >
                    <span>Markdown</span>
                    <span className="text-xs text-gray-400 font-mono">.md</span>
                  </button>
                  <button
                    onClick={() => handleExport('html')}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                  >
                    <span>Trang Web (HTML)</span>
                    <span className="text-xs text-gray-400 font-mono">.html</span>
                  </button>
                  <button
                    onClick={() => handleExport('txt')}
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
                className="px-3.5 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-lg font-medium text-xs sm:text-sm border border-gray-200 shadow-xs transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Vào phòng bằng mã</span>
              </button>
              <button
                onClick={onShareRequest}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-xs sm:text-sm transition-colors flex items-center gap-1.5 shadow-xs whitespace-nowrap"
              >
                <Share2 className="w-4 h-4 shrink-0" /> Bật chia sẻ E2EE
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 bg-gray-100 rounded-lg p-1 border border-gray-200 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsChatOpen((prev) => {
                    const next = !prev;
                    if (next) setUnreadChatCount(0);
                    return next;
                  });
                }}
                className={`relative px-2.5 py-1 rounded-md font-medium text-xs shadow-xs transition-all border flex items-center gap-1 whitespace-nowrap ${
                  isChatOpen
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
                }`}
                title="Mở khung chat phòng mã hóa E2EE"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Chat</span>
                {!isChatOpen && unreadChatCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-xs">
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                )}
              </button>
              <button
                onClick={handleCopyRoomId}
                className="text-xs text-gray-600 font-mono px-2 py-1 hover:bg-white rounded transition-colors flex items-center gap-1 whitespace-nowrap"
                title="Bấm để copy mã phòng"
              >
                <span>Mã: <strong>{roomId}</strong></span>
                {isRoomIdCopied && <span className="text-[10px] bg-green-600 text-white px-1 rounded">Đã chép</span>}
              </button>
              <button
                onClick={handleCopyLink}
                className="px-2.5 py-1 bg-white hover:bg-gray-50 text-gray-700 rounded-md font-medium text-xs shadow-xs transition-all border border-gray-200 flex items-center gap-1 whitespace-nowrap"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-green-600 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                <span className="hidden sm:inline">{isCopied ? 'Đã chép link' : 'Copy link'}</span>
              </button>
              <button
                onClick={handleDisconnectRoom}
                className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-md font-medium text-xs transition-colors flex items-center gap-1 border border-red-200 whitespace-nowrap"
                title={isCreator ? 'Hủy phòng đối với tất cả thành viên' : 'Rời phòng về chế độ nháp'}
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{isCreator ? 'Huỷ chia sẻ' : 'Rời phòng'}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Body: Vùng soạn thảo bên trái + Khung Chat cố định bên phải (không che chữ) */}
      <div className="flex-1 min-h-0 w-full flex overflow-hidden">
        <div className="flex-1 min-w-0 overflow-y-auto flex flex-col">
          <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 flex flex-col relative">
        {decryptError ? (
          <div className="absolute inset-0 bg-white/90 backdrop-blur-xs z-20 flex flex-col items-center justify-center rounded-2xl border border-red-100 p-6 text-center">
            <ShieldAlert className="w-16 h-16 text-red-500 mb-4" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Giải mã thất bại</h3>
            <p className="text-gray-500 mb-6 max-w-md text-sm">
              Mật khẩu bạn nhập không khớp với thẻ xác thực GCM của văn bản phòng <strong>{roomId}</strong>.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleDisconnectRoom}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors text-sm"
              >
                Về lại bản nháp
              </button>
              <button
                onClick={() => {
                  clearCreatorSession(roomId, false);
                  window.location.reload();
                }}
                className="px-5 py-2.5 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors text-sm"
              >
                Tải lại & Nhập lại mật khẩu
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-xs flex-1 flex flex-col">
            {/* Thanh công cụ định dạng */}
            <EditorToolbar
              editor={editor}
              onShowToast={onShowToast}
              isReadOnly={effectiveReadOnly}
              isEnforcedByOwner={isEnforcedByOwner}
              onToggleReadOnly={toggleLocalReadOnly}
              isCreator={isCreator}
              isShared={viewState === 'SHARED'}
              isLockedForViewers={isLockedForViewers}
              onToggleLockForViewers={handleToggleLockForViewers}
              isSearchOpen={isSearchOpen}
              onToggleSearch={() => setIsSearchOpen((prev) => !prev)}
            />

            {/* Thanh Tìm kiếm & Thay thế chuẩn hóa dấu tiếng Việt */}
            <SearchReplaceBar
              editor={editor}
              isOpen={isSearchOpen}
              onClose={() => setIsSearchOpen(false)}
              isReadOnly={effectiveReadOnly}
              onShowToast={onShowToast}
            />

            {/* Vùng gõ nội dung */}
            <div className="flex-1 overflow-y-auto">
              <EditorContent editor={editor} />
            </div>

            {/* Footer đếm từ & ký tự */}
            <div className="px-5 py-2 bg-gray-50/80 border-t border-gray-200 flex items-center justify-end text-xs text-gray-500 rounded-b-2xl">
              <span className="font-medium text-gray-600">{wordCount} từ</span>
              <span className="mx-1.5 text-gray-300">·</span>
              <span className="font-medium text-gray-600">{charCount} ký tự</span>
            </div>
          </div>
        )}
          </main>
        </div>

        {/* Khung Chat phòng mã hóa E2EE gắn cạnh phải */}
        {viewState === 'SHARED' && !decryptError && (
          <RoomChatPanel
            isOpen={isChatOpen}
            onClose={() => setIsChatOpen(false)}
            messages={chatMessages}
            currentClientId={doc.clientID}
            onSendMessage={handleSendChatMessage}
          />
        )}
      </div>
    </div>
  );
}

// ==========================================
// 5. BỘ ĐIỀU HƯỚNG TRẠNG THÁI (App Root)
// ==========================================
export default function App() {
  const [bootState] = useState(() => getInitialAppState());
  const [doc, setDoc] = useState(() => bootState.initialDoc);
  const [hostDocs, setHostDocs] = useState(() => bootState.initialHostDocs);
  const [activeDocId, setActiveDocId] = useState(() => bootState.initialActiveDocId);

  const [viewState, setViewState] = useState(() => bootState.initialViewState);
  const [roomId, setRoomId] = useState(() => bootState.initialRoomId);
  const [aesKey, setAesKey] = useState(null);
  const [isCreator, setIsCreator] = useState(() => bootState.initialIsCreator);

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isDocsDrawerOpen, setIsDocsDrawerOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const docRef = useRef(doc);
  const hostDocsRef = useRef(hostDocs);
  const activeDocIdRef = useRef(activeDocId);
  const viewStateRef = useRef(viewState);
  const roomIdRef = useRef(roomId);
  const isCreatorRef = useRef(isCreator);
  const deletedDocIdsRef = useRef(new Set());
  const saveTimerRef = useRef(null);

  const cancelPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  const replaceDoc = useCallback((nextDoc) => {
    docRef.current = nextDoc;
    setDoc(nextDoc);
  }, []);

  // Hủy Y.Doc cũ một cách an toàn sau khi React và TipTap đã chuyển hoàn toàn sang doc mới
  useEffect(() => {
    const current = doc;
    return () => {
      setTimeout(() => {
        try {
          current.destroy();
        } catch {
          // Bỏ qua nếu doc đã được dọn trước đó
        }
      }, 0);
    };
  }, [doc]);

  useEffect(() => {
    docRef.current = doc;
    hostDocsRef.current = hostDocs;
    activeDocIdRef.current = activeDocId;
    viewStateRef.current = viewState;
    roomIdRef.current = roomId;
    isCreatorRef.current = isCreator;
  }, [doc, hostDocs, activeDocId, viewState, roomId, isCreator]);

  const commitHostDocs = useCallback((nextDocs) => {
    hostDocsRef.current = nextDocs;
    saveHostDocs(nextDocs);
    setHostDocs(nextDocs);
  }, []);

  // Lưu bản nháp mặc định ban đầu (chỉ chạy khi khởi tạo lần đầu chưa có dữ liệu)
  useEffect(() => {
    if (bootState.needsInitialPersist) {
      saveHostDocs(bootState.initialHostDocs);
    }
    if (bootState.initialViewState === 'LOCAL' && bootState.initialActiveDocId) {
      localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, bootState.initialActiveDocId);
    }
  }, [bootState]);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  }, []);

  // Hàm lưu nhanh trạng thái hiện tại của văn bản đang mở vào danh sách của host
  const persistDocSnapshot = useCallback(
    (targetDoc, currentViewState, currentRoomId, currentIsCreator, explicitDocId = undefined) => {
      if (!currentIsCreator || !targetDoc || targetDoc.isDestroyed) return;
      if (currentViewState !== 'LOCAL' && currentViewState !== 'SHARED') return;

      const currentActiveId = explicitDocId !== undefined ? explicitDocId : activeDocIdRef.current;
      if (currentActiveId && deletedDocIdsRef.current.has(currentActiveId)) {
        return;
      }

      const currentTitle = targetDoc.getText('title').toString().trim() || 'Văn bản không tiêu đề';
      const currentPreview = extractDocPreview(targetDoc);
      const hasContent = currentTitle !== 'Văn bản không tiêu đề' || currentPreview.length > 0;

      const prevDocs = hostDocsRef.current;
      let existingIndex = -1;
      if (currentViewState === 'SHARED' && currentRoomId) {
        existingIndex = prevDocs.findIndex((d) => d.roomId === currentRoomId);
      } else if (currentActiveId) {
        existingIndex = prevDocs.findIndex((d) => d.id === currentActiveId);
      }

      const now = Date.now();
      let resolvedId = existingIndex !== -1 ? prevDocs[existingIndex].id : currentActiveId;
      let nextDocs;

      if (existingIndex !== -1) {
        const existing = prevDocs[existingIndex];
        // Nếu phòng SHARED đang chờ tải xong từ mạng mà doc cục bộ còn trống -> giữ nguyên tiêu đề & preview cũ
        if (currentViewState === 'SHARED' && !hasContent) {
          return;
        }
        const updatedItem = {
          ...existing,
          title: currentTitle,
          preview: currentPreview,
          type: currentViewState === 'SHARED' ? 'SHARED' : 'LOCAL',
          roomId: currentViewState === 'SHARED' ? currentRoomId : null,
          updatedAt: now,
        };
        nextDocs = [
          updatedItem,
          ...prevDocs.slice(0, existingIndex),
          ...prevDocs.slice(existingIndex + 1),
        ];
      } else {
        if (currentViewState === 'LOCAL' && !hasContent) {
          return;
        }
        resolvedId = resolvedId || crypto.randomUUID();
        if (explicitDocId === undefined || explicitDocId === activeDocIdRef.current) {
          activeDocIdRef.current = resolvedId;
          setActiveDocId(resolvedId);
        }
        if (currentViewState === 'LOCAL') {
          localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, resolvedId);
        }
        const newItem = {
          id: resolvedId,
          type: currentViewState === 'SHARED' ? 'SHARED' : 'LOCAL',
          roomId: currentViewState === 'SHARED' ? currentRoomId : null,
          title: currentTitle,
          preview: currentPreview,
          createdAt: now,
          updatedAt: now,
        };
        nextDocs = [newItem, ...prevDocs];
      }

      if (currentViewState === 'LOCAL' && resolvedId) {
        const saved = saveDraftState(resolvedId, targetDoc);
        if (!saved) {
          showToast(
            'Bộ nhớ trình duyệt đã đầy (có thể do nhiều ảnh lớn). Hãy xóa bớt bản nháp cũ để tránh mất dữ liệu.',
            'warning'
          );
        }
      }
      commitHostDocs(nextDocs);
    },
    [commitHostDocs, showToast]
  );

  // Tự động cập nhật tiêu đề, trích đoạn & lưu bản nháp cục bộ khi host chỉnh sửa
  useEffect(() => {
    if (!isCreator) return;
    if (viewState !== 'LOCAL' && viewState !== 'SHARED') return;

    const boundDoc = doc;
    const boundDocId = activeDocId;
    const boundViewState = viewState;
    const boundRoomId = roomId;

    const handleDocUpdate = () => {
      cancelPendingSave();
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        if (docRef.current !== boundDoc) return;
        persistDocSnapshot(boundDoc, boundViewState, boundRoomId, true, boundDocId);
      }, 300);
    };

    const handleBeforeUnload = () => {
      cancelPendingSave();
      if (boundViewState === 'LOCAL' && boundDocId && !deletedDocIdsRef.current.has(boundDocId)) {
        saveDraftState(boundDocId, boundDoc);
      }
    };

    boundDoc.on('update', handleDocUpdate);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      boundDoc.off('update', handleDocUpdate);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      cancelPendingSave();
    };
  }, [doc, activeDocId, isCreator, viewState, roomId, persistDocSnapshot, cancelPendingSave]);

  // Tự động khôi phục phiên E2EE cho chủ phòng khi reload trang mà không cần nhập lại mật khẩu
  useEffect(() => {
    if (viewState !== 'RESTORING' || !roomId) return;

    let isCancelled = false;
    (async () => {
      try {
        const restoredKey = await loadCreatorKeyFromStorage(roomId);
        if (isCancelled) return;
        if (restoredKey) {
          setAesKey(restoredKey);
          setIsCreator(true);
          setViewState('SHARED');
        } else {
          clearCreatorSession(roomId, false);
          setViewState('LOCKED');
        }
      } catch (err) {
        console.error('Lỗi khôi phục phiên chủ phòng:', err);
        if (isCancelled) return;
        clearCreatorSession(roomId, false);
        setViewState('LOCKED');
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [viewState, roomId]);

  // Tạo văn bản mới và tự động thêm vào danh sách của host
  const handleCreateNewDoc = useCallback(() => {
    cancelPendingSave();
    const wasShared = viewStateRef.current === 'SHARED' && isCreatorRef.current;

    // Lưu bản nháp hiện tại trước khi chuyển (kể cả khi chưa kịp gán activeDocId)
    if (viewStateRef.current === 'LOCAL' && isCreatorRef.current) {
      persistDocSnapshot(docRef.current, 'LOCAL', null, true, activeDocIdRef.current);
    }

    const now = Date.now();
    const newId = crypto.randomUUID();
    const newEntry = {
      id: newId,
      type: 'LOCAL',
      roomId: null,
      title: 'Văn bản không tiêu đề',
      preview: '',
      createdAt: now,
      updatedAt: now,
    };

    commitHostDocs([newEntry, ...hostDocsRef.current]);

    activeDocIdRef.current = newId;
    setActiveDocId(newId);
    localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, newId);

    replaceDoc(new Y.Doc());
    setRoomId(null);
    setAesKey(null);
    setIsCreator(true);
    setViewState('LOCAL');
    setIsDocsDrawerOpen(false);

    window.history.pushState({}, '', window.location.pathname);
    showToast(
      wasShared
        ? 'Đã tạo bản nháp mới! Phòng cũ vẫn được lưu trong Văn bản của tôi.'
        : 'Đã tạo văn bản mới và thêm vào danh sách!',
      'info'
    );
  }, [cancelPendingSave, commitHostDocs, persistDocSnapshot, replaceDoc, showToast]);

  // Mở nhanh một bản nháp hoặc phòng chia sẻ từ danh sách của host
  const handleSelectDoc = useCallback(
    async (item) => {
      if (!item) return;

      const isAlreadyOpen =
        (item.type === 'LOCAL' && viewStateRef.current === 'LOCAL' && activeDocIdRef.current === item.id) ||
        (item.type === 'SHARED' && viewStateRef.current === 'SHARED' && roomIdRef.current === item.roomId);

      if (isAlreadyOpen) {
        setIsDocsDrawerOpen(false);
        return;
      }

      cancelPendingSave();

      // Lưu bản nháp hiện tại trước khi chuyển sang văn bản khác
      if (viewStateRef.current === 'LOCAL' && isCreatorRef.current) {
        persistDocSnapshot(docRef.current, 'LOCAL', null, true, activeDocIdRef.current);
      }

      if (item.type === 'LOCAL') {
        const nextDoc = new Y.Doc();
        loadDraftStateIntoDoc(item.id, nextDoc);

        activeDocIdRef.current = item.id;
        setActiveDocId(item.id);
        localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, item.id);

        replaceDoc(nextDoc);
        setRoomId(null);
        setAesKey(null);
        setIsCreator(true);
        setViewState('LOCAL');
        setIsDocsDrawerOpen(false);

        window.history.pushState({}, '', window.location.pathname);
        return;
      }

      // Trường hợp chọn một trang đang chia sẻ (SHARED)
      if (item.type === 'SHARED' && item.roomId) {
        const targetRoomId = item.roomId;
        setIsDocsDrawerOpen(false);

        try {
          const savedKey = await loadCreatorKeyFromStorage(targetRoomId);
          if (savedKey) {
            cancelPendingSave();
            localStorage.setItem(CREATOR_FLAG_PREFIX + targetRoomId, 'true');
            activeDocIdRef.current = item.id;
            setActiveDocId(item.id);
            replaceDoc(new Y.Doc());
            setRoomId(targetRoomId);
            setAesKey(savedKey);
            setIsCreator(true);
            setViewState('SHARED');
            window.history.pushState({}, '', `?room=${targetRoomId}`);
            return;
          }
        } catch (err) {
          console.error('Lỗi nạp khóa phòng từ bộ nhớ:', err);
          clearCreatorSession(targetRoomId, false);
        }

        // Chưa có khóa lưu trong localStorage -> yêu cầu nhập mật khẩu nhưng vẫn giữ quyền chủ phòng
        cancelPendingSave();
        localStorage.setItem(CREATOR_FLAG_PREFIX + targetRoomId, 'true');
        activeDocIdRef.current = item.id;
        setActiveDocId(item.id);
        replaceDoc(new Y.Doc());
        setRoomId(targetRoomId);
        setAesKey(null);
        setIsCreator(true);
        setViewState('LOCKED');
        window.history.pushState({}, '', `?room=${targetRoomId}`);
      }
    },
    [cancelPendingSave, persistDocSnapshot, replaceDoc]
  );

  // Xóa bản nháp / trang văn bản không cần dùng đến khỏi danh sách của host
  const handleDeleteDoc = useCallback(
    (item) => {
      if (!item) return;

      deletedDocIdsRef.current.add(item.id);

      if (item.type === 'LOCAL') {
        deleteDraftState(item.id);
      } else if (item.type === 'SHARED' && item.roomId) {
        clearCreatorSession(item.roomId, true);
      }

      const isDeletingActive =
        activeDocIdRef.current === item.id ||
        (item.type === 'SHARED' && viewStateRef.current === 'SHARED' && roomIdRef.current === item.roomId);

      const nextDocs = hostDocsRef.current.filter((d) => d.id !== item.id);
      commitHostDocs(nextDocs);

      if (isDeletingActive) {
        cancelPendingSave();
        const remainingLocal = nextDocs
          .filter((d) => d.type === 'LOCAL')
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        const fallbackLocalDoc = remainingLocal[0] || null;

        if (fallbackLocalDoc) {
          const nextDoc = new Y.Doc();
          loadDraftStateIntoDoc(fallbackLocalDoc.id, nextDoc);
          activeDocIdRef.current = fallbackLocalDoc.id;
          setActiveDocId(fallbackLocalDoc.id);
          localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, fallbackLocalDoc.id);
          replaceDoc(nextDoc);
        } else {
          activeDocIdRef.current = null;
          setActiveDocId(null);
          localStorage.removeItem(ACTIVE_LOCAL_DOC_KEY);
          replaceDoc(new Y.Doc());
        }
        setRoomId(null);
        setAesKey(null);
        setIsCreator(true);
        setViewState('LOCAL');
        window.history.pushState({}, '', window.location.pathname);
      }

      showToast(
        item.type === 'LOCAL'
          ? `Đã xóa bản nháp "${item.title || 'Văn bản không tiêu đề'}".`
          : `Đã xóa "${item.title || 'Văn bản không tiêu đề'}" khỏi danh sách văn bản.`,
        'info'
      );
    },
    [cancelPendingSave, commitHostDocs, replaceDoc, showToast]
  );

  const handleCreateShare = async (password) => {
    cancelPendingSave();
    const newRoomId = crypto.randomUUID().split('-')[0];
    const key = await deriveAESKey(password, newRoomId, true);

    localStorage.setItem(CREATOR_FLAG_PREFIX + newRoomId, 'true');
    await saveCreatorKeyToStorage(newRoomId, key);

    const currentTitle = doc.getText('title').toString().trim() || 'Văn bản không tiêu đề';
    const currentPreview = extractDocPreview(doc);
    const currentId = activeDocIdRef.current;
    const now = Date.now();
    const targetId = currentId || crypto.randomUUID();

    // Chuyển mục bản nháp hiện tại sang trạng thái Đang chia sẻ và dọn bản lưu plaintext cục bộ
    deleteDraftState(targetId);
    localStorage.removeItem(ACTIVE_LOCAL_DOC_KEY);
    activeDocIdRef.current = targetId;
    setActiveDocId(targetId);

    const prevDocs = hostDocsRef.current;
    const idx = prevDocs.findIndex((d) => d.id === targetId);
    const updatedItem = {
      id: targetId,
      type: 'SHARED',
      roomId: newRoomId,
      title: currentTitle,
      preview: currentPreview,
      createdAt: idx !== -1 ? prevDocs[idx].createdAt : now,
      updatedAt: now,
    };
    const nextDocs =
      idx !== -1
        ? [updatedItem, ...prevDocs.slice(0, idx), ...prevDocs.slice(idx + 1)]
        : [updatedItem, ...prevDocs];
    commitHostDocs(nextDocs);

    setRoomId(newRoomId);
    setAesKey(key);
    setIsCreator(true);
    setViewState('SHARED');
    setIsShareModalOpen(false);

    window.history.pushState({}, '', `?room=${newRoomId}`);
    showToast(`Đã tạo phòng bảo mật "${newRoomId}" thành công!`, 'info');
  };

  const handleJoinByCode = async (targetRoomId, password) => {
    cancelPendingSave();
    // Tham gia bằng mã phòng luôn vào với vai trò Người cộng tác (Chủ phòng mở lại phòng của mình từ "Văn bản của tôi")
    const key = await deriveAESKey(password, targetRoomId, false);

    if (viewStateRef.current === 'LOCAL' && isCreatorRef.current) {
      persistDocSnapshot(docRef.current, 'LOCAL', null, true, activeDocIdRef.current);
    }

    activeDocIdRef.current = null;
    setActiveDocId(null);

    replaceDoc(new Y.Doc());
    setRoomId(targetRoomId);
    setAesKey(key);
    setIsCreator(false);
    setViewState('SHARED');
    setIsJoinModalOpen(false);

    window.history.pushState({}, '', `?room=${targetRoomId}&join=1`);
    showToast(`Đã kết nối vào phòng "${targetRoomId}" với vai trò người cộng tác!`, 'info');
  };

  const handleUnlockJoin = async (password) => {
    cancelPendingSave();
    const currentParams = new URLSearchParams(window.location.search);
    const isGuestInvite =
      currentParams.get('join') === '1' || currentParams.get('role') === 'guest';
    const wasCreator =
      !isGuestInvite &&
      (localStorage.getItem(CREATOR_FLAG_PREFIX + roomId) === 'true' ||
        hostDocsRef.current.some((d) => d.roomId === roomId));
    const key = await deriveAESKey(password, roomId, wasCreator);
    if (wasCreator) {
      localStorage.setItem(CREATOR_FLAG_PREFIX + roomId, 'true');
      await saveCreatorKeyToStorage(roomId, key);
    }
    const matchedDoc = wasCreator ? hostDocs.find((d) => d.roomId === roomId) : null;
    activeDocIdRef.current = matchedDoc ? matchedDoc.id : null;
    setActiveDocId(matchedDoc ? matchedDoc.id : null);

    replaceDoc(new Y.Doc());
    setAesKey(key);
    setIsCreator(wasCreator);
    setViewState('SHARED');
  };

  const handleStopShare = useCallback(
    (resetDocument = false, closedRoomId = null) => {
      cancelPendingSave();
      if (resetDocument === true) {
        if (closedRoomId) {
          const nextDocs = hostDocsRef.current.filter((d) => d.roomId !== closedRoomId);
          commitHostDocs(nextDocs);
        }
        activeDocIdRef.current = null;
        setActiveDocId(null);
        localStorage.removeItem(ACTIVE_LOCAL_DOC_KEY);
        replaceDoc(new Y.Doc());
      } else {
        // Chủ phòng bấm "Huỷ chia sẻ" và giữ lại nội dung -> dọn chat phiên cũ và chuyển mục trong danh sách về Bản nháp cục bộ
        const currentDoc = docRef.current;
        const yChat = currentDoc.getArray('room-chat');
        if (yChat.length > 0) {
          currentDoc.transact(() => {
            yChat.delete(0, yChat.length);
          });
        }
        const currentRoom = roomIdRef.current;
        const currentTitle = currentDoc.getText('title').toString().trim() || 'Văn bản không tiêu đề';
        const currentPreview = extractDocPreview(currentDoc);
        const now = Date.now();

        const prevDocs = hostDocsRef.current;
        const idx = prevDocs.findIndex(
          (d) => (currentRoom && d.roomId === currentRoom) || d.id === activeDocIdRef.current
        );
        const resolvedId = idx !== -1 ? prevDocs[idx].id : activeDocIdRef.current || crypto.randomUUID();
        activeDocIdRef.current = resolvedId;
        setActiveDocId(resolvedId);
        localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, resolvedId);
        saveDraftState(resolvedId, currentDoc);

        const updatedItem = {
          id: resolvedId,
          type: 'LOCAL',
          roomId: null,
          title: currentTitle,
          preview: currentPreview,
          createdAt: idx !== -1 ? prevDocs[idx].createdAt : now,
          updatedAt: now,
        };
        const nextDocs =
          idx !== -1
            ? [updatedItem, ...prevDocs.slice(0, idx), ...prevDocs.slice(idx + 1)]
            : [updatedItem, ...prevDocs];
        commitHostDocs(nextDocs);
      }

      setViewState('LOCAL');
      setRoomId(null);
      setAesKey(null);
      setIsCreator(true);
      window.history.pushState({}, '', window.location.pathname);
    },
    [cancelPendingSave, commitHostDocs, replaceDoc]
  );

  if (viewState === 'RESTORING') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center border border-gray-100">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-blue-600 animate-pulse" />
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Đang khôi phục phiên chủ phòng...</h2>
          <p className="text-gray-500 text-sm">
            Đang mở khóa tự động tài liệu <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700 font-semibold">{roomId}</span>.
          </p>
        </div>
      </div>
    );
  }

  if (viewState === 'LOCKED') {
    return (
      <>
        <Toast
          message={toast?.message}
          type={toast?.type}
          onClose={() => setToast(null)}
        />
        <UnlockScreen
          roomId={roomId}
          onUnlock={handleUnlockJoin}
          onCancel={() => handleStopShare(true)}
        />
      </>
    );
  }

  return (
    <>
      <Toast
        message={toast?.message}
        type={toast?.type}
        onClose={() => setToast(null)}
      />

      <Workspace
        doc={doc}
        viewState={viewState}
        roomId={roomId}
        aesKey={aesKey}
        isCreator={isCreator}
        hostDocsCount={hostDocs.length}
        onOpenDocsDrawer={() => {
          cancelPendingSave();
          if (isCreator && (viewState === 'LOCAL' || viewState === 'SHARED')) {
            persistDocSnapshot(doc, viewState, roomId, isCreator, activeDocId);
          }
          setIsDocsDrawerOpen(true);
        }}
        onCreateNewDoc={handleCreateNewDoc}
        initialReadOnly={bootState.initialReadOnly}
        onShareRequest={() => setIsShareModalOpen(true)}
        onJoinRequest={() => setIsJoinModalOpen(true)}
        onStopShare={handleStopShare}
        onShowToast={showToast}
      />

      {isCreator && (
        <HostDocumentsDrawer
          isOpen={isDocsDrawerOpen}
          onClose={() => setIsDocsDrawerOpen(false)}
          docs={hostDocs}
          activeDocId={activeDocId}
          activeRoomId={viewState === 'SHARED' ? roomId : null}
          onSelectDoc={handleSelectDoc}
          onCreateNewDoc={handleCreateNewDoc}
          onDeleteDoc={handleDeleteDoc}
        />
      )}

      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        onConfirm={handleCreateShare}
      />

      <JoinRoomModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        onJoin={handleJoinByCode}
      />
    </>
  );
}
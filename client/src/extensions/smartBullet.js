import { Extension } from '@tiptap/core';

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
export const BULLET_FULL_REGEX = new RegExp(`^([ \\t]*)(${BULLET_MARKER_PATTERN})([ \\t]+)(.*)$`);
export const BULLET_EMPTY_REGEX = new RegExp(`^([ \\t]*)(${BULLET_MARKER_PATTERN})([ \\t]*)$`);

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

export const SmartBullet = Extension.create({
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
            const replaceTo =
              replaceFrom + oldMarker.length + (afterSpace ? afterSpace.length : 0);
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
            blockStart +
            leadingIndent.length +
            oldMarker.length +
            (afterSpace ? afterSpace.length : 0);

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

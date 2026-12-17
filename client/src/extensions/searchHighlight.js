import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// ==========================================
// BỘ CHUẨN HÓA DẤU THANH TIẾNG VIỆT & TÌM KIẾM (Search & Replace)
// ==========================================
// Bảng 12 nguyên âm tiếng Việt (thường & hoa) với 6 thanh điệu: [ngang, sắc, huyền, hỏi, ngã, nặng]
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

// Chuẩn hóa vị trí dấu thanh trên cụm nguyên âm liền nhau (VD: "Hoá" và "Hóa" cùng về "Hóa")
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
export function normalizeVietnameseQuery(query, caseSensitive = false) {
  if (!query) return '';
  const nfc = query.normalize('NFC');
  const prepared = caseSensitive ? nfc : nfc.toLowerCase();
  const chars = Array.from(prepared);
  return canonicalizeVietnameseVowelClusters(chars).join('');
}

// Tìm tất cả vị trí khớp trong tài liệu ProseMirror kèm ánh xạ vị trí chính xác { from, to }
export function findVietnameseMatches(pmDoc, searchQuery, caseSensitive = false) {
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

export const searchHighlightPluginKey = new PluginKey('searchHighlight');

export const SearchHighlight = Extension.create({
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

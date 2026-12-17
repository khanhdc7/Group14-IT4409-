import { USER_COLORS } from '../../constants/editorConstants.js';
import { extractBlocksFromJson } from './snapshotUtils.js';

// ==========================================
// BỘ TÁCH TỪ TIẾNG VIỆT, MYERS DIFF & TÔ MÀU THEO NGƯỜI DÙNG
// ==========================================

const TOKEN_REGEX = /(\n|[ \t]+|[\p{L}\p{M}\p{N}_]+|[^\s\p{L}\p{M}\p{N}_]+)/gu;

export function tokenizeText(text, marks = []) {
  if (!text) return [];
  const normalized = text.normalize('NFC');
  const parts = normalized.match(TOKEN_REGEX) || [];
  return parts.map((piece) => ({
    kind: 'text',
    key: `T:${piece}`,
    text: piece,
    marks,
  }));
}

export function tokenizeBlocks(blocks) {
  const tokens = [];
  for (const b of blocks) {
    tokens.push({
      kind: 'block-start',
      key: `BS:${b.type}:${b.level || 0}`,
      blockType: b.type,
      level: b.level || 0,
      language: b.language || '',
    });
    if (b.type === 'image') {
      tokens.push({
        kind: 'image',
        key: `IMG:${b.assetRef || b.src || ''}:${b.width || ''}:${b.align || ''}`,
        alt: b.alt || 'Hình ảnh',
        assetRef: b.assetRef || null,
        src: b.src || null,
        width: b.width || '50%',
        align: b.align || 'center',
      });
    } else if (b.type === 'horizontalRule') {
      tokens.push({ kind: 'hr', key: 'HR' });
    } else if (Array.isArray(b.runs)) {
      for (const run of b.runs) {
        tokens.push(...tokenizeText(run.text, run.marks || []));
      }
    }
  }
  return tokens;
}

// Thuật toán Myers O(ND) diff tối ưu kèm cắt tiền tố/hậu tố chung
export function myersDiff(prevKeys, nextKeys) {
  const nTotal = prevKeys.length;
  const mTotal = nextKeys.length;

  let prefixLen = 0;
  while (
    prefixLen < nTotal &&
    prefixLen < mTotal &&
    prevKeys[prefixLen] === nextKeys[prefixLen]
  ) {
    prefixLen++;
  }

  let suffixLen = 0;
  while (
    suffixLen < nTotal - prefixLen &&
    suffixLen < mTotal - prefixLen &&
    prevKeys[nTotal - 1 - suffixLen] === nextKeys[mTotal - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const ops = [];
  for (let i = 0; i < prefixLen; i++) {
    ops.push({ type: 'equal', prevIdx: i, nextIdx: i });
  }

  const aStart = prefixLen;
  const bStart = prefixLen;
  const N = nTotal - prefixLen - suffixLen;
  const M = mTotal - prefixLen - suffixLen;

  if (N === 0) {
    for (let j = 0; j < M; j++) {
      ops.push({ type: 'insert', nextIdx: bStart + j });
    }
  } else if (M === 0) {
    for (let i = 0; i < N; i++) {
      ops.push({ type: 'delete', prevIdx: aStart + i });
    }
  } else {
    const maxD = Math.min(N + M, 1800);
    const offset = maxD;
    const v = new Int32Array(2 * maxD + 1);
    v.fill(-1);
    v[offset + 1] = 0;

    const trace = [];
    let foundD = -1;

    for (let d = 0; d <= maxD; d++) {
      const snap = new Int32Array(2 * d + 1);
      for (let k = -d; k <= d; k += 2) {
        let x;
        if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
          x = v[offset + k + 1];
        } else {
          x = v[offset + k - 1] + 1;
        }
        let y = x - k;
        while (x < N && y < M && prevKeys[aStart + x] === nextKeys[bStart + y]) {
          x++;
          y++;
        }
        v[offset + k] = x;
        snap[k + d] = x;
        if (x >= N && y >= M) {
          foundD = d;
          break;
        }
      }
      trace.push(snap);
      if (foundD !== -1) break;
    }

    if (foundD === -1) {
      for (let i = 0; i < N; i++) {
        ops.push({ type: 'delete', prevIdx: aStart + i });
      }
      for (let j = 0; j < M; j++) {
        ops.push({ type: 'insert', nextIdx: bStart + j });
      }
    } else {
      const midOps = [];
      let x = N;
      let y = M;

      for (let d = foundD; d > 0; d--) {
        const prevSnap = trace[d - 1];
        const k = x - y;
        let prevK;
        if (k === -d || (k !== d && prevSnap[k - 1 + (d - 1)] < prevSnap[k + 1 + (d - 1)])) {
          prevK = k + 1;
        } else {
          prevK = k - 1;
        }
        const prevX = prevSnap[prevK + (d - 1)];
        const prevY = prevX - prevK;

        while (x > prevX && y > prevY) {
          x--;
          y--;
          midOps.push({ type: 'equal', prevIdx: aStart + x, nextIdx: bStart + y });
        }
        if (x === prevX) {
          y--;
          midOps.push({ type: 'insert', nextIdx: bStart + y });
        } else {
          x--;
          midOps.push({ type: 'delete', prevIdx: aStart + x });
        }
      }

      while (x > 0 && y > 0) {
        x--;
        y--;
        midOps.push({ type: 'equal', prevIdx: aStart + x, nextIdx: bStart + y });
      }

      for (let i = midOps.length - 1; i >= 0; i--) {
        ops.push(midOps[i]);
      }
    }
  }

  for (let s = 0; s < suffixLen; s++) {
    ops.push({
      type: 'equal',
      prevIdx: nTotal - suffixLen + s,
      nextIdx: mTotal - suffixLen + s,
    });
  }

  return ops;
}

function isWordToken(tok) {
  return tok && tok.kind === 'text' && /[\p{L}\p{N}]/u.test(tok.text);
}

function applyEntryToDisplayStream(displayTokens, nextTokens, entry, { keepDeleted = true } = {}) {
  const liveIndices = [];
  const liveKeys = [];

  for (let i = 0; i < displayTokens.length; i++) {
    if (!displayTokens[i].isDeleted) {
      liveIndices.push(i);
      liveKeys.push(displayTokens[i].key);
    }
  }

  const nextKeys = nextTokens.map((t) => t.key);
  const ops = myersDiff(liveKeys, nextKeys);

  const result = [];
  let cursor = 0;

  const flushDeletedBefore = (targetIdx) => {
    while (cursor < targetIdx) {
      if (displayTokens[cursor].isDeleted) {
        result.push(displayTokens[cursor]);
      }
      cursor++;
    }
  };

  for (const op of ops) {
    if (op.type === 'equal') {
      const dispIdx = liveIndices[op.prevIdx];
      flushDeletedBefore(dispIdx);
      const prevTok = displayTokens[dispIdx];
      const nextTok = nextTokens[op.nextIdx];
      result.push({
        ...prevTok,
        marks: nextTok.marks || prevTok.marks,
        width: nextTok.width || prevTok.width,
        align: nextTok.align || prevTok.align,
      });
      cursor = dispIdx + 1;
    } else if (op.type === 'delete') {
      const dispIdx = liveIndices[op.prevIdx];
      flushDeletedBefore(dispIdx);
      const prevTok = displayTokens[dispIdx];
      if (keepDeleted) {
        const isSelfUndo = prevTok.status === 'added' && prevTok.authorId === entry.authorId;
        if (!isSelfUndo) {
          result.push({
            ...prevTok,
            isDeleted: true,
            status: 'deleted',
            deletedBy: {
              authorId: entry.authorId,
              authorName: entry.authorName,
              authorColor: entry.authorColor,
              timestamp: entry.timestamp,
            },
          });
        }
      }
      cursor = dispIdx + 1;
    } else if (op.type === 'insert') {
      const nextTok = nextTokens[op.nextIdx];
      result.push({
        ...nextTok,
        isDeleted: false,
        status: 'added',
        authorId: entry.authorId,
        authorName: entry.authorName,
        authorColor: entry.authorColor,
        timestamp: entry.timestamp,
      });
    }
  }

  flushDeletedBefore(displayTokens.length);
  return result;
}

function mergeAdjacentInlineSpans(tokens) {
  const merged = [];
  for (const tok of tokens) {
    if (tok.kind !== 'text') {
      merged.push(tok);
      continue;
    }
    const marksKey = JSON.stringify(tok.marks || []);
    const last = merged.length > 0 ? merged[merged.length - 1] : null;
    if (
      last &&
      last.kind === 'text' &&
      last.status === tok.status &&
      last.isDeleted === tok.isDeleted &&
      last.authorId === tok.authorId &&
      last.deletedBy?.authorId === tok.deletedBy?.authorId &&
      last._marksKey === marksKey
    ) {
      last.text += tok.text;
    } else {
      merged.push({ ...tok, _marksKey: marksKey });
    }
  }
  return merged;
}

function reconstructVisualBlocks(displayTokens) {
  const blocks = [];
  let currentBlock = null;

  for (const tok of displayTokens) {
    if (tok.kind === 'block-start') {
      if (currentBlock) {
        currentBlock.tokens = mergeAdjacentInlineSpans(currentBlock.tokens);
        blocks.push(currentBlock);
      }
      currentBlock = {
        blockType: tok.blockType || 'paragraph',
        level: tok.level || 0,
        language: tok.language || '',
        isDeleted: Boolean(tok.isDeleted),
        status: tok.status || 'unchanged',
        authorId: tok.authorId || null,
        authorName: tok.authorName || null,
        authorColor: tok.authorColor || null,
        deletedBy: tok.deletedBy || null,
        tokens: [],
      };
    } else {
      if (!currentBlock) {
        currentBlock = {
          blockType: 'paragraph',
          level: 0,
          language: '',
          isDeleted: false,
          status: 'unchanged',
          tokens: [],
        };
      }
      currentBlock.tokens.push(tok);
    }
  }

  if (currentBlock) {
    currentBlock.tokens = mergeAdjacentInlineSpans(currentBlock.tokens);
    blocks.push(currentBlock);
  }

  return blocks;
}

function createUnchangedTokens(tokens) {
  return tokens.map((t) => ({
    ...t,
    isDeleted: false,
    status: 'unchanged',
    authorId: null,
    authorName: null,
    authorColor: null,
  }));
}

// Tính dữ liệu hiển thị có tô màu theo từng người dùng cho bản ghi được chọn
export function computeRecordDiffView(records, selectedRecordIndex, mode = 'record') {
  if (
    !records ||
    records.length === 0 ||
    selectedRecordIndex < 0 ||
    selectedRecordIndex >= records.length
  ) {
    return {
      blocks: [],
      titleTokens: [],
      titleChanged: false,
      statsByAuthor: [],
      totalAddedWords: 0,
      totalDeletedWords: 0,
    };
  }

  const targetRecord = records[selectedRecordIndex];
  let displayTokens = [];
  let titleStream = [];

  if (mode === 'cumulative') {
    for (let rIdx = 0; rIdx <= selectedRecordIndex; rIdx++) {
      const rec = records[rIdx];
      for (const entry of rec.entries) {
        const nextTokens = tokenizeBlocks(extractBlocksFromJson(entry.snapshot));
        if (entry.isBaseline && rIdx === 0) {
          displayTokens = createUnchangedTokens(nextTokens);
          titleStream = createUnchangedTokens(tokenizeText(entry.title || ''));
        } else {
          displayTokens = applyEntryToDisplayStream(displayTokens, nextTokens, entry, {
            keepDeleted: false,
          });
          titleStream = applyEntryToDisplayStream(
            titleStream,
            tokenizeText(entry.title || ''),
            entry,
            { keepDeleted: false }
          );
        }
      }
    }
  } else {
    const baseEntry = targetRecord.baseEntry;
    if (baseEntry) {
      displayTokens = createUnchangedTokens(
        tokenizeBlocks(extractBlocksFromJson(baseEntry.snapshot))
      );
      titleStream = createUnchangedTokens(tokenizeText(baseEntry.title || ''));
    }

    if (targetRecord.isBaseline) {
      displayTokens = createUnchangedTokens(
        tokenizeBlocks(extractBlocksFromJson(targetRecord.finalEntry?.snapshot))
      );
      titleStream = createUnchangedTokens(tokenizeText(targetRecord.finalEntry?.title || ''));
    } else {
      for (const entry of targetRecord.entries) {
        const nextTokens = tokenizeBlocks(extractBlocksFromJson(entry.snapshot));
        displayTokens = applyEntryToDisplayStream(displayTokens, nextTokens, entry, {
          keepDeleted: true,
        });
        titleStream = applyEntryToDisplayStream(
          titleStream,
          tokenizeText(entry.title || ''),
          entry,
          { keepDeleted: true }
        );
      }
    }
  }

  const statsMap = new Map();
  const ensureStat = (authorId, authorName, authorColor) => {
    if (!authorId) return null;
    if (!statsMap.has(authorId)) {
      statsMap.set(authorId, {
        authorId,
        authorName: authorName || 'Thành viên',
        authorColor: authorColor || USER_COLORS[0],
        addedWords: 0,
        deletedWords: 0,
        addedImages: 0,
        deletedImages: 0,
      });
    }
    return statsMap.get(authorId);
  };

  if (mode === 'record') {
    for (const c of targetRecord.contributors) {
      ensureStat(c.authorId, c.authorName, c.authorColor);
    }
  }

  let totalAddedWords = 0;
  let totalDeletedWords = 0;

  for (const tok of displayTokens) {
    if (tok.status === 'added' && tok.authorId) {
      const st = ensureStat(tok.authorId, tok.authorName, tok.authorColor);
      if (isWordToken(tok)) {
        st.addedWords += 1;
        totalAddedWords += 1;
      } else if (tok.kind === 'image') {
        st.addedImages += 1;
      }
    } else if (tok.status === 'deleted' && tok.deletedBy?.authorId) {
      const st = ensureStat(
        tok.deletedBy.authorId,
        tok.deletedBy.authorName,
        tok.deletedBy.authorColor
      );
      if (isWordToken(tok)) {
        st.deletedWords += 1;
        totalDeletedWords += 1;
      } else if (tok.kind === 'image') {
        st.deletedImages += 1;
      }
    }
  }

  const titleChanged = titleStream.some((t) => t.status === 'added' || t.status === 'deleted');

  return {
    blocks: reconstructVisualBlocks(displayTokens),
    titleTokens: mergeAdjacentInlineSpans(titleStream),
    titleChanged,
    statsByAuthor: Array.from(statsMap.values()),
    totalAddedWords,
    totalDeletedWords,
  };
}

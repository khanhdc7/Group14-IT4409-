import { USER_COLORS } from '../../constants/editorConstants.js';
import {
  dehydrateEditorJson,
  computeContentSignature,
  isSnapshotEmpty,
} from './snapshotUtils.js';

// ==========================================
// GHI & GOM NHÓM BẢN GHI LỊCH SỬ (CỬA SỔ 5 PHÚT)
// ==========================================

export const HISTORY_GROUP_WINDOW_MS = 5 * 60 * 1000; // 5 phút
export const MAX_HISTORY_ENTRIES = 200;

// Ghi bản ghi chỉnh sửa vào Y.Array('edit-history') an toàn với CRDT
export function recordHistoryEntry(doc, payload, windowMs = HISTORY_GROUP_WINDOW_MS) {
  if (!doc || doc.isDestroyed || !payload) return false;

  const yHistory = doc.getArray('edit-history');
  const assetsMap = doc.getMap('edit-history-assets');
  const now = payload.timestamp || Date.now();
  const cleanTitle = (payload.title || '').trim() || 'Văn bản không tiêu đề';

  let recorded = false;
  doc.transact(() => {
    const dehydratedSnapshot = dehydrateEditorJson(payload.snapshot, assetsMap);
    const signature = computeContentSignature(cleanTitle, dehydratedSnapshot);

    // Nếu tài liệu đã có sẵn nội dung trước khi lịch sử được bật -> ghi 1 mốc gốc trước
    if (yHistory.length === 0 && payload.baselineSnapshot && !payload.isBaseline) {
      const baseTitle = (payload.baselineTitle || '').trim() || 'Văn bản không tiêu đề';
      const dehydratedBase = dehydrateEditorJson(payload.baselineSnapshot, assetsMap);
      const baseSignature = computeContentSignature(baseTitle, dehydratedBase);
      if (!isSnapshotEmpty(baseTitle, dehydratedBase) && baseSignature !== signature) {
        yHistory.push([
          {
            id: `baseline-${now - 1}`,
            isBaseline: true,
            authorId: 'baseline',
            authorName: 'Nội dung ban đầu',
            authorColor: '#64748b',
            startedAt: now - 1,
            timestamp: now - 1,
            editCount: 1,
            title: baseTitle,
            snapshot: dehydratedBase,
            signature: baseSignature,
          },
        ]);
      }
    }

    const len = yHistory.length;
    const lastEntry = len > 0 ? yHistory.get(len - 1) : null;

    if (lastEntry && lastEntry.signature === signature && !payload.isRestore) {
      return;
    }

    const canCoalesceWithLast =
      Boolean(lastEntry) &&
      !lastEntry.isBaseline &&
      !lastEntry.isRestore &&
      !payload.isRestore &&
      !payload.isBaseline &&
      lastEntry.authorId === payload.authorId &&
      now - lastEntry.timestamp <= windowMs;

    if (canCoalesceWithLast) {
      const updatedEntry = {
        ...lastEntry,
        authorName: payload.authorName || lastEntry.authorName,
        authorColor: payload.authorColor || lastEntry.authorColor,
        startedAt: lastEntry.startedAt ?? lastEntry.timestamp,
        timestamp: now,
        editCount: (lastEntry.editCount || 1) + 1,
        title: cleanTitle,
        snapshot: dehydratedSnapshot,
        signature,
      };
      yHistory.delete(len - 1, 1);
      yHistory.insert(len - 1, [updatedEntry]);
      recorded = true;
    } else {
      const newEntry = {
        id:
          payload.id ||
          (typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `hist-${now}-${Math.random().toString(36).slice(2, 8)}`),
        isBaseline: Boolean(payload.isBaseline),
        isRestore: Boolean(payload.isRestore),
        restoredFromTime: payload.restoredFromTime || null,
        authorId: payload.authorId || 'unknown',
        authorName: payload.authorName || 'Thành viên',
        authorColor: payload.authorColor || USER_COLORS[0],
        startedAt: now,
        timestamp: now,
        editCount: 1,
        title: cleanTitle,
        snapshot: dehydratedSnapshot,
        signature,
      };
      yHistory.push([newEntry]);
      recorded = true;
    }

    if (yHistory.length > MAX_HISTORY_ENTRIES) {
      yHistory.delete(0, yHistory.length - MAX_HISTORY_ENTRIES);
    }
  }, 'edit-history');

  return recorded;
}

// Gom nhóm các lần chỉnh sửa liên tiếp cách nhau tối đa 5 phút thành 1 bản ghi
export function groupEntriesIntoRecords(rawEntries = [], windowMs = HISTORY_GROUP_WINDOW_MS) {
  const valid = rawEntries
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .filter(({ entry }) => entry && typeof entry === 'object' && entry.timestamp);

  if (valid.length === 0) return [];

  valid.sort((a, b) => {
    const aTime = a.entry.startedAt ?? a.entry.timestamp;
    const bTime = b.entry.startedAt ?? b.entry.timestamp;
    if (aTime !== bTime) return aTime - bTime;
    if (a.entry.timestamp !== b.entry.timestamp) return a.entry.timestamp - b.entry.timestamp;
    return a.originalIndex - b.originalIndex;
  });

  const records = [];

  for (const { entry } of valid) {
    const eStart = entry.startedAt ?? entry.timestamp;
    const eEnd = entry.timestamp;

    if (entry.isBaseline) {
      records.push({
        id: entry.id,
        isBaseline: true,
        isRestore: false,
        startedAt: eStart,
        savedAt: eEnd,
        entries: [entry],
      });
      continue;
    }

    const lastRec = records.length > 0 ? records[records.length - 1] : null;
    const canJoinPrevious =
      lastRec &&
      !lastRec.isBaseline &&
      !entry.isRestore &&
      !lastRec.isRestore &&
      eStart - lastRec.savedAt <= windowMs;

    if (canJoinPrevious) {
      lastRec.entries.push(entry);
      lastRec.startedAt = Math.min(lastRec.startedAt, eStart);
      lastRec.savedAt = Math.max(lastRec.savedAt, eEnd);
    } else {
      records.push({
        id: entry.id,
        isBaseline: false,
        isRestore: Boolean(entry.isRestore),
        restoredFromTime: entry.restoredFromTime || null,
        startedAt: eStart,
        savedAt: eEnd,
        entries: [entry],
      });
    }
  }

  return records.map((rec, idx) => {
    const contributorMap = new Map();
    for (const e of rec.entries) {
      const existing = contributorMap.get(e.authorId);
      if (existing) {
        existing.authorName = e.authorName || existing.authorName;
        existing.authorColor = e.authorColor || existing.authorColor;
        existing.turns += 1;
        existing.lastEditAt = Math.max(existing.lastEditAt, e.timestamp);
      } else {
        contributorMap.set(e.authorId, {
          authorId: e.authorId,
          authorName: e.authorName || 'Thành viên',
          authorColor: e.authorColor || USER_COLORS[0],
          turns: 1,
          lastEditAt: e.timestamp,
        });
      }
    }

    const prevRec = idx > 0 ? records[idx - 1] : null;
    const baseEntry = prevRec ? prevRec.entries[prevRec.entries.length - 1] : null;
    const finalEntry = rec.entries[rec.entries.length - 1];

    return {
      ...rec,
      recordIndex: idx,
      contributors: Array.from(contributorMap.values()),
      baseEntry,
      finalEntry,
    };
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import {
  HISTORY_GROUP_WINDOW_MS,
  recordHistoryEntry,
  groupEntriesIntoRecords,
  computeRecordDiffView,
  hydrateEditorJson,
  pickDistinctColor,
} from '../utils/editHistory/index.js';

const makeParagraphDoc = (text) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
});

test('Gom các lần chỉnh sửa cách nhau <= 5 phút vào 1 bản ghi và tách bản ghi khi > 5 phút', () => {
  const doc = new Y.Doc();
  const baseTime = 1766000000000;
  const MIN = 60 * 1000;

  recordHistoryEntry(doc, {
    authorId: 'user-a',
    authorName: 'An',
    authorColor: '#2563eb',
    title: 'Báo cáo',
    snapshot: makeParagraphDoc('Xin chào'),
    timestamp: baseTime,
  });

  recordHistoryEntry(doc, {
    authorId: 'user-a',
    authorName: 'An',
    authorColor: '#2563eb',
    title: 'Báo cáo',
    snapshot: makeParagraphDoc('Xin chào nhóm 14'),
    timestamp: baseTime + 3 * MIN,
  });

  recordHistoryEntry(doc, {
    authorId: 'user-b',
    authorName: 'Bình',
    authorColor: '#7c3aed',
    title: 'Báo cáo',
    snapshot: makeParagraphDoc('Xin chào nhóm 14 IT4409'),
    timestamp: baseTime + 7 * MIN,
  });

  recordHistoryEntry(doc, {
    authorId: 'user-b',
    authorName: 'Bình',
    authorColor: '#7c3aed',
    title: 'Báo cáo cuối kỳ',
    snapshot: makeParagraphDoc('Xin chào nhóm 14 IT4409 hoàn thành'),
    timestamp: baseTime + 13 * MIN,
  });

  const records = groupEntriesIntoRecords(
    doc.getArray('edit-history').toArray(),
    HISTORY_GROUP_WINDOW_MS
  );
  assert.equal(records.length, 2);

  assert.equal(records[0].startedAt, baseTime);
  assert.equal(records[0].savedAt, baseTime + 7 * MIN);
  assert.equal(records[0].contributors.length, 2);
  assert.deepEqual(
    records[0].contributors.map((c) => c.authorColor),
    ['#2563eb', '#7c3aed']
  );

  assert.equal(records[1].startedAt, baseTime + 13 * MIN);
  assert.equal(records[1].savedAt, baseTime + 13 * MIN);
  assert.equal(records[1].contributors.length, 1);
  assert.equal(records[1].contributors[0].authorName, 'Bình');
});

test('Đúng biên 5 phút (300000ms) gộp chung 1 bản ghi, 5 phút + 1ms tách thành 2 bản ghi', () => {
  const doc = new Y.Doc();
  const t0 = 1766005000000;

  recordHistoryEntry(doc, {
    authorId: 'u1',
    authorName: 'User 1',
    authorColor: '#2563eb',
    title: 'Doc',
    snapshot: makeParagraphDoc('A'),
    timestamp: t0,
  });

  recordHistoryEntry(doc, {
    authorId: 'u2',
    authorName: 'User 2',
    authorColor: '#16a34a',
    title: 'Doc',
    snapshot: makeParagraphDoc('A B'),
    timestamp: t0 + 5 * 60 * 1000,
  });

  recordHistoryEntry(doc, {
    authorId: 'u2',
    authorName: 'User 2',
    authorColor: '#16a34a',
    title: 'Doc',
    snapshot: makeParagraphDoc('A B C'),
    timestamp: t0 + 10 * 60 * 1000 + 1,
  });

  const records = groupEntriesIntoRecords(doc.getArray('edit-history').toArray());
  assert.equal(records.length, 2);
  assert.equal(records[0].contributors.length, 2);
  assert.equal(records[0].savedAt, t0 + 5 * 60 * 1000);
  assert.equal(records[1].savedAt, t0 + 10 * 60 * 1000 + 1);
});

test('Tô màu chính xác theo từng người dùng trong cùng 1 bản ghi 5 phút (thêm & xóa + cumulative)', () => {
  const doc = new Y.Doc();
  const t0 = 1766010000000;
  const MIN = 60 * 1000;

  recordHistoryEntry(doc, {
    authorId: 'user-a',
    authorName: 'An',
    authorColor: '#2563eb',
    title: 'Tài liệu',
    snapshot: makeParagraphDoc('Báo cáo tuần 1'),
    timestamp: t0,
  });

  recordHistoryEntry(doc, {
    authorId: 'user-b',
    authorName: 'Bình',
    authorColor: '#7c3aed',
    title: 'Tài liệu',
    snapshot: makeParagraphDoc('Báo cáo tuần 2 phần B'),
    timestamp: t0 + 10 * MIN,
  });

  recordHistoryEntry(doc, {
    authorId: 'user-a',
    authorName: 'An',
    authorColor: '#2563eb',
    title: 'Tài liệu',
    snapshot: makeParagraphDoc('Báo cáo tuần 2 phần B đã duyệt'),
    timestamp: t0 + 12 * MIN,
  });

  const records = groupEntriesIntoRecords(doc.getArray('edit-history').toArray());
  assert.equal(records.length, 2);

  const diffRec2 = computeRecordDiffView(records, 1, 'record');
  const tokens = diffRec2.blocks[0].tokens;

  const deletedByBinh = tokens.find((t) => t.status === 'deleted' && t.text.includes('1'));
  assert.ok(deletedByBinh);
  assert.equal(deletedByBinh.deletedBy.authorColor, '#7c3aed');

  const addedByBinh = tokens.find((t) => t.status === 'added' && t.text.includes('phần B'));
  assert.ok(addedByBinh);
  assert.equal(addedByBinh.authorColor, '#7c3aed');

  const addedByAn = tokens.find((t) => t.status === 'added' && t.text.includes('đã duyệt'));
  assert.ok(addedByAn);
  assert.equal(addedByAn.authorColor, '#2563eb');

  const cumulative = computeRecordDiffView(records, 1, 'cumulative');
  const cumTokens = cumulative.blocks[0].tokens;
  const origByAn = cumTokens.find((t) => t.text.includes('Báo cáo'));
  assert.equal(origByAn.authorColor, '#2563eb');
  const partByBinh = cumTokens.find((t) => t.text.includes('phần B'));
  assert.equal(partByBinh.authorColor, '#7c3aed');
});

test('Chống trùng lặp ảnh base64, đồng bộ CRDT Yjs và chọn màu không trùng', () => {
  const docHost = new Y.Doc();
  const docGuest = new Y.Doc();

  const fakeImg = 'data:image/png;base64,' + 'A'.repeat(256);
  const snapshotWithImg = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Ảnh minh họa' }] },
      { type: 'image', attrs: { src: fakeImg, alt: 'demo.png', width: '50%', align: 'center' } },
    ],
  };

  recordHistoryEntry(docHost, {
    authorId: 'host-1',
    authorName: 'Chủ phòng',
    authorColor: '#2563eb',
    title: 'Tài liệu có ảnh',
    snapshot: snapshotWithImg,
    timestamp: 1766020000000,
  });

  const rawEntry = docHost.getArray('edit-history').get(0);
  assert.equal(rawEntry.snapshot.content[1].attrs.src, null);
  assert.ok(rawEntry.snapshot.content[1].attrs.assetRef);

  Y.applyUpdate(docGuest, Y.encodeStateAsUpdate(docHost), 'remote');
  const guestRecords = groupEntriesIntoRecords(docGuest.getArray('edit-history').toArray());
  assert.equal(guestRecords.length, 1);

  const hydrated = hydrateEditorJson(
    guestRecords[0].finalEntry.snapshot,
    docGuest.getMap('edit-history-assets')
  );
  assert.equal(hydrated.content[1].attrs.src, fakeImg);

  const distinct = pickDistinctColor(['#2563eb', '#7c3aed']);
  assert.notEqual(distinct, '#2563eb');
  assert.notEqual(distinct, '#7c3aed');
});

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
} from '../client/src/utils/editHistory/index.js';

// ============================================================
// CÁC HÀM LÕI TỪ ỨNG DỤNG (E2EE AES-GCM + PBKDF2 + MARKDOWN)
// ============================================================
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
    case 'blockquote':
      return children.map(serializeToMarkdown).join('\n\n').split('\n').map((l) => `> ${l}`).join('\n');
    case 'codeBlock': {
      const lang = node.attrs?.language || '';
      const rawCode = children.map((c) => c.text || '').join('');
      return `\`\`\`${lang}\n${rawCode}\n\`\`\``;
    }
    case 'horizontalRule':
      return '---';
    default:
      return children.map(serializeToMarkdown).join('');
  }
}

// ============================================================
// BỘ 10 TESTCASE TỰ ĐỘNG CHO E2EE, YJS CRDT, PHÂN QUYỀN & EXPORT
// ============================================================

test('TC01 [E2EE] PBKDF2 dẫn xuất cùng khóa AES-256 khi nhập cùng mật khẩu và mã phòng', async () => {
  const keyHost = await deriveAESKey('matkhau123', 'room7237');
  const keyGuest = await deriveAESKey('matkhau123', 'room7237');

  const plain = new TextEncoder().encode('Báo cáo nhóm 14 IT4409');
  const encrypted = await encryptData(plain, keyHost);
  const decrypted = await decryptData(encrypted, keyGuest);

  assert.equal(new TextDecoder().decode(decrypted), 'Báo cáo nhóm 14 IT4409');
});

test('TC02 [E2EE] Salt riêng theo mã phòng ngăn dùng khóa phòng khác để giải mã', async () => {
  const keyRoomA = await deriveAESKey('123456', 'roomAAAA');
  const keyRoomB = await deriveAESKey('123456', 'roomBBBB');

  const encrypted = await encryptData(new TextEncoder().encode('Dữ liệu bí mật'), keyRoomA);
  await assert.rejects(() => decryptData(encrypted, keyRoomB));
});

test('TC03 [E2EE] IV ngẫu nhiên 12 byte tạo ra 2 bản mã khác nhau cho cùng 1 nội dung', async () => {
  const key = await deriveAESKey('123456', 'room1111');
  const plain = new TextEncoder().encode('Nội dung lặp lại');

  const cipher1 = await encryptData(plain, key);
  const cipher2 = await encryptData(plain, key);

  assert.notDeepEqual(cipher1.slice(0, 12), cipher2.slice(0, 12));
  assert.notDeepEqual(cipher1, cipher2);
});

test('TC04 [E2EE] Nhập sai mật khẩu bị thẻ xác thực AES-GCM 128-bit từ chối ngay', async () => {
  const rightKey = await deriveAESKey('matkhau_dung', 'room2222');
  const wrongKey = await deriveAESKey('matkhau_sai!', 'room2222');

  const encrypted = await encryptData(new TextEncoder().encode('Tài liệu bảo mật'), rightKey);
  await assert.rejects(() => decryptData(encrypted, wrongKey));
});

test('TC05 [E2EE] Sửa đổi dù chỉ 1 bit trên bản mã bị phát hiện toàn vẹn (Anti-Tampering)', async () => {
  const key = await deriveAESKey('123456', 'room3333');
  const encrypted = await encryptData(new TextEncoder().encode('Không được sửa gói tin này'), key);

  // Lật 1 bit ở byte cuối cùng của bản mã
  const tampered = new Uint8Array(encrypted);
  tampered[tampered.length - 1] ^= 0x01;

  await assert.rejects(() => decryptData(tampered, key));
});

test('TC06 [CRDT + E2EE] Đồng bộ 2 tầng Yjs qua gói mã hóa giữ nguyên văn bản và tiêu đề', async () => {
  const key = await deriveAESKey('secret999', 'room4444');
  const docHost = new Y.Doc();
  const docGuest = new Y.Doc();

  docHost.getText('title').insert(0, 'Báo cáo IT4409');
  docHost.getText('content').insert(0, 'Nội dung cộng tác thời gian thực');

  const rawUpdate = Y.encodeStateAsUpdate(docHost);
  const encryptedBlob = await encryptData(rawUpdate, key);

  // Máy khách giải mã và áp dụng vào Y.Doc cục bộ
  const decryptedUpdate = await decryptData(encryptedBlob, key);
  Y.applyUpdate(docGuest, decryptedUpdate, 'remote');

  assert.equal(docGuest.getText('title').toString(), 'Báo cáo IT4409');
  assert.equal(docGuest.getText('content').toString(), 'Nội dung cộng tác thời gian thực');
});

test('TC07 [CRDT] Xung đột đồng thời: người A chèn "a" vào giữa "aa", người B xóa 2 chữ "a" ban đầu', () => {
  const docA = new Y.Doc();
  const docB = new Y.Doc();
  docA.getText('t').insert(0, 'aa');
  Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

  // Chỉnh sửa đồng thời khi chưa thấy nhau (online cùng lúc hoặc offline)
  const updateA = (() => {
    let captured;
    docA.once('update', (u) => { captured = u; });
    docA.getText('t').insert(1, 'a');
    return captured;
  })();

  const updateB = (() => {
    let captured;
    docB.once('update', (u) => { captured = u; });
    docB.getText('t').delete(0, 2);
    return captured;
  })();

  // Đồng bộ chéo
  Y.applyUpdate(docA, updateB);
  Y.applyUpdate(docB, updateA);

  // Cả 2 máy phải hội tụ về đúng 1 chữ "a" mới chèn
  assert.equal(docA.getText('t').toString(), 'a');
  assert.equal(docB.getText('t').toString(), 'a');
});

test('TC08 [CRDT] Xung đột chèn cùng vị trí 0 hội tụ giống hệt nhau bất kể thứ tự nhận gói', () => {
  const docA = new Y.Doc();
  const docB = new Y.Doc();
  docA.clientID = 100;
  docB.clientID = 200;

  docA.getText('t').insert(0, '1');
  docB.getText('t').insert(0, '2');

  const uA = Y.encodeStateAsUpdate(docA);
  const uB = Y.encodeStateAsUpdate(docB);

  const view1 = new Y.Doc();
  Y.applyUpdate(view1, uA);
  Y.applyUpdate(view1, uB);

  const view2 = new Y.Doc();
  Y.applyUpdate(view2, uB);
  Y.applyUpdate(view2, uA);

  assert.equal(view1.getText('t').toString(), view2.getText('t').toString());
  assert.equal(view1.getText('t').toString().length, 2);
});

test('TC09 [Compaction & Lock] Nén 50 cập nhật thành 1 snapshot và giữ nguyên cờ Khóa người xem', async () => {
  const key = await deriveAESKey('compact123', 'room5555');
  const docHost = new Y.Doc();
  const sharedDoc = new Y.Doc();
  const sharedArray = sharedDoc.getArray('e2ee-updates');

  // Chủ phòng gõ 50 ký tự liên tiếp và bật khóa người xem
  for (let i = 0; i < 50; i++) {
    let u;
    docHost.once('update', (upd) => { u = upd; });
    docHost.getText('body').insert(i, 'x');
    sharedArray.push([await encryptData(u, key)]);
  }
  docHost.getMap('docConfig').set('lockedForViewers', true);

  assert.equal(sharedArray.length, 50);

  // Nén lịch sử thành đúng 1 snapshot mã hóa
  const fullSnapshot = Y.encodeStateAsUpdate(docHost);
  const encryptedSnapshot = await encryptData(fullSnapshot, key);
  sharedDoc.transact(() => {
    sharedArray.delete(0, sharedArray.length);
    sharedArray.push([encryptedSnapshot]);
  });

  assert.equal(sharedArray.length, 1);

  // Người xem giải mã 1 snapshot duy nhất phải nhận đủ 50 ký tự + trạng thái khóa
  const docViewer = new Y.Doc();
  const decrypted = await decryptData(sharedArray.get(0), key);
  Y.applyUpdate(docViewer, decrypted, 'remote');

  assert.equal(docViewer.getText('body').toString(), 'x'.repeat(50));
  assert.equal(docViewer.getMap('docConfig').get('lockedForViewers'), true);
});

test('TC10 [Export] Chuyển đổi JSON TipTap sang Markdown giữ nguyên đầy đủ định dạng', () => {
  const sampleDoc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Tiêu đề chính' }] },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Đậm', marks: [{ type: 'bold' }] },
          { type: 'text', text: ' ' },
          { type: 'text', text: 'Nghiêng', marks: [{ type: 'italic' }] },
          { type: 'text', text: ' ' },
          { type: 'text', text: 'Gạch chân', marks: [{ type: 'underline' }] },
          { type: 'text', text: ' ' },
          { type: 'text', text: 'Gạch ngang', marks: [{ type: 'strike' }] },
        ],
      },
      {
        type: 'blockquote',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Trích dẫn' }] }],
      },
      {
        type: 'codeBlock',
        attrs: { language: 'js' },
        content: [{ type: 'text', text: 'const x = 1;' }],
      },
    ],
  };

  const md = serializeToMarkdown(sampleDoc);
  assert.equal(
    md,
    '# Tiêu đề chính\n\n**Đậm** *Nghiêng* <u>Gạch chân</u> ~~Gạch ngang~~\n\n> Trích dẫn\n\n```js\nconst x = 1;\n```'
  );
});

test('TC11 [E2EE Chat] Tin nhắn chat phòng được mã hóa AES-GCM, đồng bộ chuẩn và xóa sạch khi hủy chia sẻ', async () => {
  const key = await deriveAESKey('chatSecret99', 'room6666');
  const docHost = new Y.Doc();
  const docGuest = new Y.Doc();

  // Host gửi tin nhắn vào mảng Yjs room-chat với origin 'chat-message'
  let chatUpdate;
  docHost.once('update', (u, origin) => {
    assert.equal(origin, 'chat-message');
    chatUpdate = u;
  });
  docHost.transact(() => {
    docHost.getArray('room-chat').push([{
      id: 'msg-1',
      senderName: 'Chủ phòng',
      senderColor: '#2563eb',
      senderId: docHost.clientID,
      text: 'Mọi người kiểm tra lại mục 2 nhé!',
      timestamp: 1735000000000,
    }]);
  }, 'chat-message');

  // Mã hóa gói tin nhắn (server chỉ thấy ciphertext)
  const encryptedChat = await encryptData(chatUpdate, key);
  const rawStr = new TextDecoder('latin1').decode(encryptedChat);
  assert.equal(rawStr.includes('kiểm tra lại mục 2'), false);

  // Guest giải mã và áp dụng vào Y.Doc của mình
  const decryptedChat = await decryptData(encryptedChat, key);
  Y.applyUpdate(docGuest, decryptedChat, 'remote');

  const guestMessages = docGuest.getArray('room-chat').toArray();
  assert.equal(guestMessages.length, 1);
  assert.equal(guestMessages[0].senderName, 'Chủ phòng');
  assert.equal(guestMessages[0].text, 'Mọi người kiểm tra lại mục 2 nhé!');

  // Khi Chủ phòng hủy chia sẻ -> xóa toàn bộ lịch sử chat phòng
  const hostChatArr = docHost.getArray('room-chat');
  docHost.transact(() => {
    hostChatArr.delete(0, hostChatArr.length);
  });
  assert.equal(hostChatArr.length, 0);
});

const makeParagraphDoc = (text) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
});

test('TC12 [Edit History] Gom các lần chỉnh sửa cách nhau <= 5 phút vào 1 bản ghi và tách bản ghi khi > 5 phút', () => {
  const doc = new Y.Doc();
  const baseTime = 1766000000000;
  const MIN = 60 * 1000;

  // User A chỉnh sửa lúc t = 0
  recordHistoryEntry(doc, {
    authorId: 'user-a',
    authorName: 'An',
    authorColor: '#2563eb',
    title: 'Báo cáo',
    snapshot: makeParagraphDoc('Xin chào'),
    timestamp: baseTime,
  });

  // User A tiếp tục sửa lúc t = +3 phút (<= 5 phút -> gộp chung)
  recordHistoryEntry(doc, {
    authorId: 'user-a',
    authorName: 'An',
    authorColor: '#2563eb',
    title: 'Báo cáo',
    snapshot: makeParagraphDoc('Xin chào nhóm 14'),
    timestamp: baseTime + 3 * MIN,
  });

  // User B sửa lúc t = +7 phút (cách lần sửa trước 4 phút <= 5 phút -> cùng bản ghi 1)
  recordHistoryEntry(doc, {
    authorId: 'user-b',
    authorName: 'Bình',
    authorColor: '#7c3aed',
    title: 'Báo cáo',
    snapshot: makeParagraphDoc('Xin chào nhóm 14 IT4409'),
    timestamp: baseTime + 7 * MIN,
  });

  // User B sửa tiếp lúc t = +13 phút (cách lần trước 6 phút > 5 phút -> sang bản ghi 2)
  recordHistoryEntry(doc, {
    authorId: 'user-b',
    authorName: 'Bình',
    authorColor: '#7c3aed',
    title: 'Báo cáo cuối kỳ',
    snapshot: makeParagraphDoc('Xin chào nhóm 14 IT4409 hoàn thành'),
    timestamp: baseTime + 13 * MIN,
  });

  const records = groupEntriesIntoRecords(doc.getArray('edit-history').toArray(), HISTORY_GROUP_WINDOW_MS);
  assert.equal(records.length, 2);

  // Bản ghi 1: chứa cả An và Bình, lưu thời gian bắt đầu & thời gian lưu cuối
  assert.equal(records[0].startedAt, baseTime);
  assert.equal(records[0].savedAt, baseTime + 7 * MIN);
  assert.equal(records[0].contributors.length, 2);
  assert.deepEqual(
    records[0].contributors.map((c) => c.authorColor),
    ['#2563eb', '#7c3aed']
  );

  // Bản ghi 2: chỉ có Bình, lưu thời gian t + 13 phút
  assert.equal(records[1].startedAt, baseTime + 13 * MIN);
  assert.equal(records[1].savedAt, baseTime + 13 * MIN);
  assert.equal(records[1].contributors.length, 1);
  assert.equal(records[1].contributors[0].authorName, 'Bình');
});

test('TC13 [Edit History] Tô màu chính xác theo từng người dùng trong cùng 1 bản ghi 5 phút (thêm & xóa)', () => {
  const doc = new Y.Doc();
  const t0 = 1766010000000;
  const MIN = 60 * 1000;

  // Bản ghi 1: An tạo câu gốc
  recordHistoryEntry(doc, {
    authorId: 'user-a',
    authorName: 'An',
    authorColor: '#2563eb',
    title: 'Tài liệu',
    snapshot: makeParagraphDoc('Báo cáo tuần 1'),
    timestamp: t0,
  });

  // Bản ghi 2 (cách 10 phút): Bình sửa "1" -> "2" và thêm "phần B", sau đó An thêm "đã duyệt" trong cùng 5 phút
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

  const records = groupEntriesIntoRecords(doc.getArray('edit-history').toArray(), HISTORY_GROUP_WINDOW_MS);
  assert.equal(records.length, 2);

  // Xem diff của bản ghi 2: Bình có màu tím (#7c3aed), An có màu xanh (#2563eb)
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

  // Chế độ tô màu toàn văn bản (cumulative): "Báo cáo tuần" của An (#2563eb), "2 phần B" của Bình (#7c3aed)
  const cumulative = computeRecordDiffView(records, 1, 'cumulative');
  const cumTokens = cumulative.blocks[0].tokens;
  const origByAn = cumTokens.find((t) => t.text.includes('Báo cáo'));
  assert.equal(origByAn.authorColor, '#2563eb');
  const partByBinh = cumTokens.find((t) => t.text.includes('phần B'));
  assert.equal(partByBinh.authorColor, '#7c3aed');
});

test('TC14 [Edit History + E2EE] Lịch sử chỉnh sửa và ảnh chống trùng lặp được mã hóa E2EE & đồng bộ chuẩn', async () => {
  const key = await deriveAESKey('historySecret99', 'room7777');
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

  // Kiểm tra ảnh base64 đã được tách sang edit-history-assets
  const rawEntry = docHost.getArray('edit-history').get(0);
  assert.equal(rawEntry.snapshot.content[1].attrs.src, null);
  assert.ok(rawEntry.snapshot.content[1].attrs.assetRef);

  // Mã hóa & đồng bộ sang Guest
  const encrypted = await encryptData(Y.encodeStateAsUpdate(docHost), key);
  const decrypted = await decryptData(encrypted, key);
  Y.applyUpdate(docGuest, decrypted, 'remote');

  const guestRecords = groupEntriesIntoRecords(docGuest.getArray('edit-history').toArray());
  assert.equal(guestRecords.length, 1);

  const hydrated = hydrateEditorJson(
    guestRecords[0].finalEntry.snapshot,
    docGuest.getMap('edit-history-assets')
  );
  assert.equal(hydrated.content[1].attrs.src, fakeImg);

  // Kiểm tra chọn màu không trùng cho người dùng mới
  const distinct = pickDistinctColor(['#2563eb', '#7c3aed']);
  assert.notEqual(distinct, '#2563eb');
  assert.notEqual(distinct, '#7c3aed');
});

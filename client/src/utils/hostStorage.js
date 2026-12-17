import * as Y from 'yjs';
import { CREATOR_FLAG_PREFIX, CREATOR_KEY_PREFIX } from './crypto';

// ==========================================
// LƯU TRỮ DANH SÁCH VĂN BẢN / BẢN NHÁP CỦA CHỦ PHÒNG (Host Documents)
// ==========================================

export const HOST_DOCS_STORAGE_KEY = 'e2ee_host_docs_v1';
export const DRAFT_STATE_PREFIX = 'e2ee_draft_state_';
export const ACTIVE_LOCAL_DOC_KEY = 'e2ee_active_local_doc_id';

export function uint8ArrayToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function extractDocPreview(yDoc, maxLen = 110) {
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

export function loadHostDocs() {
  try {
    const raw = localStorage.getItem(HOST_DOCS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHostDocs(docs) {
  try {
    localStorage.setItem(HOST_DOCS_STORAGE_KEY, JSON.stringify(docs));
  } catch (err) {
    console.error('Không thể lưu danh sách văn bản:', err);
  }
}

export function saveDraftState(docId, yDoc) {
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

export function loadDraftStateIntoDoc(docId, yDoc) {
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

export function deleteDraftState(docId) {
  if (!docId) return;
  localStorage.removeItem(DRAFT_STATE_PREFIX + docId);
}

export function formatRelativeTime(timestamp) {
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

export function getInitialAppState() {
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

// ==========================================
// LÕI MẬT MÃ: E2EE (Zero-Knowledge AES-GCM)
// ==========================================

export const CREATOR_FLAG_PREFIX = 'e2ee_creator_';
export const CREATOR_KEY_PREFIX = 'e2ee_creator_key_';

export async function deriveAESKey(password, roomId, extractable = false) {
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

export async function saveCreatorKeyToStorage(roomId, aesKey) {
  if (!roomId || !aesKey) return;
  try {
    const jwk = await crypto.subtle.exportKey('jwk', aesKey);
    localStorage.setItem(CREATOR_KEY_PREFIX + roomId, JSON.stringify(jwk));
  } catch (err) {
    console.error('Không thể lưu khóa chủ phòng:', err);
  }
}

export async function loadCreatorKeyFromStorage(roomId) {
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

export function clearCreatorSession(roomId, removeCreatorFlag = true) {
  if (!roomId) return;
  localStorage.removeItem(CREATOR_KEY_PREFIX + roomId);
  if (removeCreatorFlag) {
    localStorage.removeItem(CREATOR_FLAG_PREFIX + roomId);
  }
}

export async function encryptData(uint8Array, aesKey) {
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

export async function decryptData(blob, aesKey) {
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

import { USER_COLORS } from '../constants/editorConstants.js';

// ==========================================
// HỒ SƠ NGƯỜI DÙNG CỐ ĐỊNH THEO TRÌNH DUYỆT & TIỆN ÍCH MÀU SẮC
// ==========================================

export const BROWSER_USER_STORAGE_KEY = 'e2ee_browser_user_v1';

export function getRandomColor() {
  return USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
}

export function pickDistinctColor(usedColors = []) {
  const normalizedUsed = new Set(
    usedColors.filter(Boolean).map((c) => String(c).toLowerCase())
  );
  const available = USER_COLORS.filter((c) => !normalizedUsed.has(c.toLowerCase()));
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }
  return getRandomColor();
}

export function hexToRgba(hex, alpha = 0.18) {
  if (!hex || typeof hex !== 'string') return `rgba(37, 99, 235, ${alpha})`;
  let clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (clean.length !== 6) return `rgba(37, 99, 235, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(37, 99, 235, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Tạo hoặc đọc hồ sơ người dùng cố định gắn liền với trình duyệt (localStorage)
export function loadOrCreateBrowserUser() {
  try {
    const raw = localStorage.getItem(BROWSER_USER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id && parsed.name && parsed.color) {
        return parsed;
      }
    }
  } catch {
    // Bỏ qua nếu localStorage không khả dụng
  }

  const randomNum = Math.floor(100 + Math.random() * 900);
  const created = {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `user-${Date.now()}-${randomNum}`,
    name: `Thành viên #${randomNum}`,
    color: getRandomColor(),
  };
  saveBrowserUser(created);
  return created;
}

export function saveBrowserUser(user) {
  try {
    localStorage.setItem(BROWSER_USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Bỏ qua
  }
}

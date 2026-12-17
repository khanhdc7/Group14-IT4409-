// ==========================================
// CHUẨN HÓA SNAPSHOT & CHỐNG TRÙNG LẶP ẢNH CHO LỊCH SỬ
// ==========================================

function computeAssetFingerprint(dataUrl) {
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(dataUrl.length / 2048));
  for (let i = 0; i < dataUrl.length; i += step) {
    hash ^= dataUrl.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `img_${dataUrl.length}_${(hash >>> 0).toString(36)}`;
}

// Tách dữ liệu ảnh base64 lớn sang Y.Map riêng (edit-history-assets) để snapshot nhẹ
export function dehydrateEditorJson(node, assetsMap) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    return node.map((item) => dehydrateEditorJson(item, assetsMap));
  }

  const copy = { ...node };
  if (copy.type === 'image' && copy.attrs && typeof copy.attrs.src === 'string') {
    const src = copy.attrs.src;
    if (src.startsWith('data:') && assetsMap) {
      const assetRef = computeAssetFingerprint(src);
      if (typeof assetsMap.has === 'function') {
        if (!assetsMap.has(assetRef)) {
          assetsMap.set(assetRef, src);
        }
      } else if (!assetsMap[assetRef]) {
        assetsMap[assetRef] = src;
      }
      copy.attrs = {
        ...copy.attrs,
        src: null,
        assetRef,
      };
    }
  }

  if (Array.isArray(copy.content)) {
    copy.content = copy.content.map((child) => dehydrateEditorJson(child, assetsMap));
  }
  return copy;
}

// Nạp lại dữ liệu ảnh từ edit-history-assets khi xem trước hoặc khôi phục bản ghi
export function hydrateEditorJson(node, assetsMap) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    return node.map((item) => hydrateEditorJson(item, assetsMap));
  }

  const copy = { ...node };
  if (copy.type === 'image' && copy.attrs) {
    const { assetRef, src, ...rest } = copy.attrs;
    let resolvedSrc = src;
    if (!resolvedSrc && assetRef && assetsMap) {
      resolvedSrc =
        typeof assetsMap.get === 'function'
          ? assetsMap.get(assetRef)
          : assetsMap[assetRef];
    }
    copy.attrs = {
      ...rest,
      src: resolvedSrc || '',
    };
  }

  if (Array.isArray(copy.content)) {
    copy.content = copy.content.map((child) => hydrateEditorJson(child, assetsMap));
  }
  return copy;
}

export function computeContentSignature(title, dehydratedJson) {
  return `${title || ''}::${JSON.stringify(dehydratedJson || null)}`;
}

// Chuyển TipTap JSON thành danh sách khối chuẩn hóa để diff & hiển thị
export function extractBlocksFromJson(docJson) {
  if (!docJson || !Array.isArray(docJson.content)) return [];
  const blocks = [];

  const collectInlineRuns = (children = []) => {
    const runs = [];
    for (const child of children) {
      if (!child) continue;
      if (child.type === 'text' && typeof child.text === 'string') {
        runs.push({
          text: child.text,
          marks: Array.isArray(child.marks) ? child.marks : [],
        });
      } else if (child.type === 'hardBreak') {
        runs.push({ text: '\n', marks: [] });
      } else if (Array.isArray(child.content)) {
        runs.push(...collectInlineRuns(child.content));
      }
    }
    return runs;
  };

  const visitBlock = (node, wrapperType = null) => {
    if (!node) return;
    if (node.type === 'paragraph') {
      blocks.push({
        type: wrapperType || 'paragraph',
        runs: collectInlineRuns(node.content),
      });
    } else if (node.type === 'heading') {
      blocks.push({
        type: 'heading',
        level: node.attrs?.level || 1,
        runs: collectInlineRuns(node.content),
      });
    } else if (node.type === 'codeBlock') {
      blocks.push({
        type: 'codeBlock',
        language: node.attrs?.language || '',
        runs: collectInlineRuns(node.content),
      });
    } else if (node.type === 'blockquote') {
      if (Array.isArray(node.content) && node.content.length > 0) {
        for (const child of node.content) {
          visitBlock(child, 'blockquote');
        }
      } else {
        blocks.push({ type: 'blockquote', runs: [] });
      }
    } else if (node.type === 'image') {
      blocks.push({
        type: 'image',
        alt: node.attrs?.alt || 'Hình ảnh',
        assetRef: node.attrs?.assetRef || null,
        src: node.attrs?.src || null,
        width: node.attrs?.width || '50%',
        align: node.attrs?.align || 'center',
      });
    } else if (node.type === 'horizontalRule') {
      blocks.push({ type: 'horizontalRule' });
    } else if (Array.isArray(node.content)) {
      for (const child of node.content) {
        visitBlock(child, wrapperType);
      }
    }
  };

  for (const child of docJson.content) {
    visitBlock(child, null);
  }
  return blocks;
}

export function isSnapshotEmpty(title, docJson) {
  const cleanTitle = (title || '').trim();
  const hasCustomTitle = cleanTitle.length > 0 && cleanTitle !== 'Văn bản không tiêu đề';
  if (hasCustomTitle) return false;
  const blocks = extractBlocksFromJson(docJson);
  for (const b of blocks) {
    if (b.type === 'image' || b.type === 'horizontalRule') return false;
    if (b.runs && b.runs.some((r) => r.text && r.text.trim().length > 0)) {
      return false;
    }
  }
  return true;
}

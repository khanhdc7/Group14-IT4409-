// ==========================================
// XỬ LÝ HÌNH ẢNH & XUẤT TÀI LIỆU (.md, .html, .txt)
// ==========================================

// Đọc và tối ưu dung lượng ảnh để đồng bộ E2EE mượt mà
export function processImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('File không phải là hình ảnh'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const MAX_DIM = 1200;
        let { width, height } = img;
        if (width <= MAX_DIM && height <= MAX_DIM && file.size <= 500 * 1024) {
          resolve(dataUrl);
          return;
        }
        if (width > height && width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, 0.85));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Chuyển đổi cấu trúc JSON của TipTap sang Markdown giữ nguyên định dạng
export function serializeToMarkdown(node) {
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
    case 'blockquote': {
      const inner = children.map(serializeToMarkdown).join('\n\n');
      return inner
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    }
    case 'codeBlock': {
      const lang = node.attrs?.language || '';
      const rawCode = children.map((c) => c.text || '').join('');
      return `\`\`\`${lang}\n${rawCode}\n\`\`\``;
    }
    case 'bulletList':
      return children.map((item) => `- ${serializeToMarkdown(item)}`).join('\n');
    case 'orderedList':
      return children
        .map((item, idx) => `${(node.attrs?.start || 1) + idx}. ${serializeToMarkdown(item)}`)
        .join('\n');
    case 'listItem':
      return children.map(serializeToMarkdown).join('\n  ');
    case 'horizontalRule':
      return '---';
    default:
      return children.map(serializeToMarkdown).join('');
  }
}

// Xuất và tải file tài liệu xuống thiết bị người dùng
export function exportDocumentFile(editor, title, format) {
  if (!editor) return;

  const currentTitle = title.trim() || 'tai-lieu';
  let content;
  let filename = `${currentTitle}.${format}`;
  let mimeType = 'text/plain';

  if (format === 'html') {
    content = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title>${currentTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1f2937; }
    h1 { border-bottom: 2px solid #e5e7eb; padding-bottom: 8px; }
    blockquote { border-left: 4px solid #3b82f6; padding-left: 12px; color: #4b5563; font-style: italic; }
    code { background: #f1f5f9; color: #0f172a; padding: 2px 5px; border-radius: 4px; font-family: monospace; }
    pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 6px; overflow-x: auto; }
    pre code { background: transparent; color: inherit; padding: 0; }
  </style>
</head>
<body>
  <h1>${currentTitle}</h1>
  ${editor.getHTML()}
</body>
</html>`;
    mimeType = 'text/html';
  } else if (format === 'md') {
    const markdownBody = serializeToMarkdown(editor.getJSON());
    content = `# ${currentTitle}\n\n${markdownBody}\n`;
    mimeType = 'text/markdown';
    filename = `${currentTitle}.md`;
  } else {
    content = `${currentTitle}\n\n${editor.getText()}`;
    filename = `${currentTitle}.txt`;
  }

  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

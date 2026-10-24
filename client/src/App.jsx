import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import { generateRoomKey } from './utils/crypto';

// ydoc có thể giữ cố định cho một phiên làm việc của trang
const ydoc = new Y.Doc();

const COLORS = ['#958DF1', '#F98181', '#FBBC88', '#FAF594', '#70CFF8', '#94FADB', '#B9F18D'];
const getRandomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

export default function App() {
  const [provider, setProvider] = useState(null);
  const [currentUser] = useState(() => ({
    name: `Người dùng ${Math.floor(Math.random() * 1000)}`,
    color: getRandomColor(),
  }));

  useEffect(() => {
    let wsProvider = null;

    const initializeSession = async () => {
  let hash = window.location.hash;
  let roomKey = '';

  // SỬA TẠI ĐÂY:
  if (hash.startsWith('#key=')) {
    // Đã có key trên URL -> lấy ra dùng
    roomKey = hash.replace('#key=', '');
  } else {
    // Chưa có key -> tạo key mới và gán vào URL
    roomKey = await generateRoomKey();
    window.location.hash = `#key=${roomKey}`;
  }

  // Khởi tạo provider với password để mã hóa E2EE
  wsProvider = new WebsocketProvider(
    'ws://localhost:1234',
    'secure-room',
    ydoc,
    { password: roomKey }
  );

  setProvider(wsProvider);
};

    initializeSession();

    return () => {
      if (wsProvider) wsProvider.destroy();
    };
  }, []);

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ history: false }),
        Collaboration.configure({
          document: ydoc,
        }),
        provider && CollaborationCursor.configure({
          provider: provider,
          user: currentUser,
        }),
      ].filter(Boolean),
    },
    [provider] // Re-bind extension khi provider đã sẵn sàng
  );

  if (!provider || !editor) {
    return <div style={{ padding: '2rem' }}>Đang khởi tạo phiên mã hóa an toàn...</div>;
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '850px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Secure Workspace</h2>
        <span style={{ color: currentUser.color, fontWeight: 'bold' }}>
          ● {currentUser.name}
        </span>
      </div>

      <p style={{ color: 'gray', fontSize: '14px' }}>
        Gửi toàn bộ URL (bao gồm cả phần <code>#key=...</code>) cho người khác để cùng giải mã và soạn thảo.
      </p>

      <div style={{ border: '1px solid #ccc', borderRadius: '6px', padding: '1rem', minHeight: '400px' }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

// Hàm phụ trợ kiểm tra định dạng hash
function pilotKey(hash) {
  return hash.startsWith('#key=');
}
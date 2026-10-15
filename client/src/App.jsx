import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import { generateRoomKey } from './utils/crypto';

// Đưa việc khởi tạo Y.Doc và Provider vào trong một đối tượng tĩnh
// để đảm bảo React không bị mất tham chiếu khi re-render
const ydoc = new Y.Doc();
const provider = new WebsocketProvider('ws://localhost:1234', 'secure-room', ydoc);

export default function App() {
  const [isKeyReady, setIsKeyReady] = useState(false);

  useEffect(() => {
    const initializeSession = async () => {
      let hash = window.location.hash;
      if (!hash.startsWith('#key=')) {
        const newKey = await generateRoomKey();
        window.location.hash = `#key=${newKey}`;
      }
      setIsKeyReady(true);
    };
    initializeSession();
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: false }),
      // Tiptap v3 yêu cầu truyền đúng thuộc tính document
      Collaboration.configure({ 
        document: ydoc 
      }),
      // Sửa lỗi 'Cannot read properties of undefined (reading 'doc')'
      // bằng cách thiết lập rõ ràng provider thay vì để mặc định
      CollaborationCursor.configure({
        provider: provider,
        user: { 
          name: `Người dùng ${Math.floor(Math.random() * 100)}`, 
          color: '#f783ac' 
        }
      })
    ],
  });

  if (!isKeyReady) return <div>Đang khởi tạo phiên làm việc...</div>;

  return (
    <div style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto' }}>
      <h2 style={{ fontFamily: 'sans-serif' }}>Secure Workspace</h2>
      <p style={{ color: 'gray', fontSize: '14px' }}>
        Gửi URL (bao gồm cả phần #key) cho người khác để cùng soạn thảo.
      </p>
      <div style={{ border: '1px solid #ccc', padding: '1rem', minHeight: '400px' }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

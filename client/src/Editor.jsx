import React, { useEffect, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import './index.css'

// Danh sách màu ngẫu nhiên cho con trỏ người dùng
const COLORS = ['#958DF1', '#F98181', '#FBBC88', '#FAF594', '#70CFF8', '#94FADB', '#B9F18D']
const getRandomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)]

export default function Editor({ roomName = 'demo-room' }) {
  const [status, setStatus] = useState('connecting')
  const [currentUser] = useState(() => ({
    name: `User-${Math.floor(Math.random() * 1000)}`,
    color: getRandomColor(),
  }))

  const [ydoc] = useState(() => new Y.Doc())
  const [provider, setProvider] = useState(null)

  useEffect(() => {
    // 1. Tạo kết nối WebSocket tới server
    const wsProvider = new WebsocketProvider(
      'ws://localhost:1234',
      roomName,
      ydoc
    )

    wsProvider.on('status', (event) => {
      setStatus(event.status) // 'connected' | 'connecting' | 'disconnected'
    })

    setProvider(wsProvider)

    // Dọn dẹp kết nối khi unmount
    return () => {
      wsProvider.destroy()
      ydoc.destroy()
    }
  }, [roomName, ydoc])

  // 2. Khởi tạo Tiptap editor gắn kèm Yjs
  const editor = useEditor(
    {
      extensions: [
        // Tắt history mặc định của Tiptap vì Yjs tự quản lý undo/redo
        StarterKit.configure({
          history: false,
        }),
        Collaboration.configure({
          document: ydoc,
        }),
        provider && CollaborationCursor.configure({
          provider: provider,
          user: currentUser,
        }),
      ].filter(Boolean),
    },
    [provider]
  )

  if (!editor || !provider) {
    return <div style={{ padding: 20 }}>Đang khởi tạo trình soạn thảo...</div>
  }

  return (
    <div className="editor-container">
      {/* Thanh thông tin trạng thái & người dùng */}
      <div className="editor-header">
        <div>
          Trạng thái:{' '}
          <span style={{ color: status === 'connected' ? 'green' : 'red', fontWeight: 'bold' }}>
            {status}
          </span>{' '}
          | Phòng: <strong>{roomName}</strong>
        </div>
        <div>
          Bạn là:{' '}
          <span style={{ color: currentUser.color, fontWeight: 'bold' }}>
            ● {currentUser.name}
          </span>
        </div>
      </div>

      {/* Thanh công cụ định dạng đơn giản */}
      <div className="editor-toolbar">
        <button
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={editor.isActive('bold') ? 'is-active' : ''}
        >
          In đậm
        </button>
        <button
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={editor.isActive('italic') ? 'is-active' : ''}
        >
          In nghiêng
        </button>
        <button
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          className={editor.isActive('heading', { level: 1 }) ? 'is-active' : ''}
        >
          H1
        </button>
        <button
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={editor.isActive('heading', { level: 2 }) ? 'is-active' : ''}
        >
          H2
        </button>
        <button
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={editor.isActive('bulletList') ? 'is-active' : ''}
        >
          Danh sách
        </button>
      </div>

      {/* Vùng soạn thảo văn bản */}
      <EditorContent editor={editor} className="editor-content" />
    </div>
  )
}
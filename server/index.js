const denv = require('dotenv').config();
const WebSocket = require('ws');
const http = require('http');
const Y = require('yjs');
const { setupWSConnection, setPersistence } = require('y-websocket/bin/utils');
const { MongodbPersistence } = require('y-mongodb-provider');

// Đọc từ biến môi trường
const MONGODB_URI = process.env.MONGODB_URI;
const PORT = process.env.PORT || 1234;

if (!MONGODB_URI) {
  console.error("LỖI: Chưa cấu hình MONGODB_URI trong file .env");
  process.exit(1);
}
// Khởi tạo kết nối lưu trữ
const mdb = new MongodbPersistence(MONGODB_URI, {
  collectionName: 'e2ee-documents',
  flushSize: 100, 
  multipleCollections: false
});

// Ghi đè trạng thái từ RAM xuống Database
setPersistence({
  bindState: async (docName, ydoc) => {
    const persistedYdoc = await mdb.getYDoc(docName);
    const newUpdates = Y.encodeStateAsUpdate(ydoc);
    mdb.storeUpdate(docName, newUpdates);
    Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(persistedYdoc));
    
    ydoc.on('update', update => {
      mdb.storeUpdate(docName, update);
    });
  },
  writeState: async (docName, ydoc) => {
    await mdb.flushDocument(docName);
  }
});

const server = http.createServer((request, response) => {
  response.writeHead(200, { 'Content-Type': 'text/plain' });
  response.end('E2EE Yjs Signaling Server with MongoDB');
});

const wss = new WebSocket.Server({ server });

wss.on('connection', (conn, req) => {
  setupWSConnection(conn, req, { gc: true });
});

server.listen(1234, () => {
  console.log(`Server đang chạy tại ws://localhost:${PORT}`);
  console.log('Đã kết nối luồng lưu trữ tới MongoDB Atlas');
});
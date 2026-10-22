const WebSocket = require('ws');
const http = require('http');
const Y = require('yjs');
const { setupWSConnection, setPersistence } = require('y-websocket/bin/utils');
const { MongodbPersistence } = require('y-mongodb-provider');

// Chuỗi kết nối đã được tối ưu hóa tham số mạng
const MONGODB_URI = "mongodb+srv://nhom14_db_user:project14-IT4409@project-it4409.nfrgtsu.mongodb.net/it4409project_db?retryWrites=true&w=majority";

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
  console.log('Server đang chạy tại ws://localhost:1234');
  console.log('Đã kết nối luồng lưu trữ tới MongoDB Atlas');
});
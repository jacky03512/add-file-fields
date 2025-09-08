"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const prisma_1 = require("./prisma");
const cors_1 = __importDefault(require("cors"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
dotenv_1.default.config();
const app = (0, express_1.default)();
const port = process.env.PORT || 3000;
// 設定 multer 上傳路徑
const upload = (0, multer_1.default)({
    dest: path_1.default.join(__dirname, '../uploads')
});
app.use((0, cors_1.default)({
    origin: '*', // 允許所有網域
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['Content-Type']
}));
// 提供靜態檔案 (上傳後的檔案可下載)
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
// 提供首頁 (一個簡單的 HTML，上傳 / 下載按鈕)
app.get('/', (req, res) => {
    res.sendFile(path_1.default.join(__dirname, '../public/index.html'));
});
// 建立訊息 (含圖片/檔案)
app.post('/messages', upload.single('file'), (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { username, content } = req.body;
    const file = req.file;
    if (typeof username !== 'string' || typeof content !== 'string') {
        return res.status(400).json({
            error: 'username and content must be strings'
        });
    }
    let fileUrl = null;
    let fileName = null;
    let fileType = null;
    if (file) {
        fileUrl = `/uploads/${file.filename}`;
        fileName = file.originalname;
        fileType = file.mimetype;
    }
    const message = yield prisma_1.prisma.message.create({
        data: {
            username,
            content,
            fileUrl,
            fileName,
            fileType
        }
    });
    // 廣播給所有 WebSocket 客戶端
    io.emit('new-message', message);
    res.status(201).json(message);
}));
// 取得所有訊息 (含檔案連結)
app.get('/messages', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const messages = yield prisma_1.prisma.message.findMany({
        orderBy: { createdAt: 'desc' }
    });
    res.json(messages);
}));
// 刪除訊息
app.delete('/messages/:id', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
        return res.status(400).json({ error: 'Invalid ID' });
    }
    try {
        yield prisma_1.prisma.message.delete({
            where: { id }
        });
        res.status(204).send();
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to delete message' });
    }
}));
/* -------------------------------
   ✅ 改用 httpServer + socket.io
-------------------------------- */
const httpServer = (0, http_1.createServer)(app);
const io = new socket_io_1.Server(httpServer, {
    cors: {
        origin: '*'
    }
});
// WebSocket: 當用戶連線
io.on('connection', (socket) => {
    console.log('A user connected');
    socket.on('disconnect', () => {
        console.log('A user disconnected');
    });
});
// 啟動伺服器
httpServer.listen(port, () => {
    console.log(`✅ Server is running at http://0.0.0.0:${port}`);
});

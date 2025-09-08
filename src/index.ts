import express from 'express'
import multer from 'multer'
import path from 'path'
import dotenv from 'dotenv'
import { prisma } from './prisma'
import cors from 'cors'
import { createServer } from 'http'
import { Server } from 'socket.io'

dotenv.config()
const app = express()
const port = process.env.PORT || 3000

// 設定 multer 上傳路徑
const upload = multer({
  dest: path.join(__dirname, '../uploads')
})

app.use(cors({
  origin: '*',        // 允許所有網域
  methods: ['GET', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type']
}))

// 提供靜態檔案 (上傳後的檔案可下載)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')))

// 提供首頁 (一個簡單的 HTML，上傳 / 下載按鈕)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'))
})

// 建立訊息 (含圖片/檔案)
app.post('/messages', upload.single('file'), async (req, res) => {
  const { username, content } = req.body
  const file = req.file

  if (typeof username !== 'string' || typeof content !== 'string') {
    return res.status(400).json({
      error: 'username and content must be strings'
    })
  }

  let fileUrl: string | null = null
  let fileName: string | null = null
  let fileType: string | null = null

  if (file) {
    fileUrl = `/uploads/${file.filename}`
    fileName = file.originalname
    fileType = file.mimetype
  }

  const message = await prisma.message.create({
    data: {
      username,
      content,
      fileUrl,
      fileName,
      fileType
    }
  })

  // 廣播給所有 WebSocket 客戶端
  io.emit('new-message', message)

  res.status(201).json(message)
})

// 取得所有訊息 (含檔案連結)
app.get('/messages', async (req, res) => {
  const messages = await prisma.message.findMany({
    orderBy: { createdAt: 'desc' }
  })
  res.json(messages)
})

// 刪除訊息
app.delete('/messages/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10)
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid ID' })
  }

  try {
    await prisma.message.delete({
      where: { id }
    })
    res.status(204).send()
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Failed to delete message' })
  }
})

/* -------------------------------
   ✅ 改用 httpServer + socket.io
-------------------------------- */
const httpServer = createServer(app)
const io = new Server(httpServer, {
  cors: {
    origin: '*'
  }
})

// WebSocket: 當用戶連線
io.on('connection', (socket) => {
  console.log('A user connected')

  socket.on('disconnect', () => {
    console.log('A user disconnected')
  })
})

// 啟動伺服器
httpServer.listen(port, () => {
  console.log(`✅ Server is running at http://0.0.0.0:${port}`)
})
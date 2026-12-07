require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const sequelize = require('./config/database');
const connectMongo = require('./config/mongo');
const authRoutes = require('./routes/authRoutes');
const roomRoutes = require('./routes/roomRoutes');
const errorHandler = require('./middleware/errorHandler');
const registerChatSocket = require('./socket/chatSocket');
const registerGameSocket = require('./socket/gameSocket');
require('./models/userModel');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost';

if (!process.env.JWT_SECRET) throw new Error('Не задан JWT_SECRET в server/.env');

app.use(cors({
  origin: CLIENT_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.get('/', (_req, res) => res.send('API мультиплеерного Тетриса работает'));
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'tetris-backend' });
});
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use((_req, res) => res.status(404).json({ success: false, error: 'Запрашиваемый эндпоинт не найден' }));
app.use(errorHandler);

const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN, methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling']
});
registerChatSocket(io);
registerGameSocket(io);

(async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    console.log('PostgreSQL подключена; таблица Users готова');
    await connectMongo();
    server.listen(PORT, () => console.log(`Tetris API + Socket.IO запущен: http://localhost:${PORT}`));
  } catch (error) {
    console.error('Не удалось запустить сервер:', error.message);
    process.exit(1);
  }
})();

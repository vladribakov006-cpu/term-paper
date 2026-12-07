const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Room = require('../models/Room');
const ChatMessage = require('../models/ChatMessage');

const MAX_MESSAGE_LENGTH = 500;
const MAX_MESSAGES_PER_WINDOW = 8;
const RATE_WINDOW_MS = 5000;

function registerChatSocket(io) {
  // Проверяем JWT до установления соединения.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('Требуется авторизация'));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(payload.id);
      if (!user) return next(new Error('Пользователь не найден'));
      socket.user = { id: user.id, nickname: user.username };
      next();
    } catch (_error) {
      next(new Error('Недействительный токен авторизации'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] ${socket.user.nickname} подключился: ${socket.id}`);
    socket.data.joinedRooms = new Set();
    socket.data.rate = { startedAt: Date.now(), count: 0 };

    socket.on('chat:join', async (payload = {}, acknowledge = () => {}) => {
      try {
        const roomId = String(payload.roomId || '');
        if (!/^[a-f\d]{24}$/i.test(roomId)) {
          return acknowledge({ ok: false, error: 'Некорректный идентификатор комнаты' });
        }
        const room = await Room.findById(roomId).select('_id name roomName');
        if (!room) return acknowledge({ ok: false, error: 'Игровая комната не найдена' });

        const socketRoom = `game-room:${roomId}`;
        await socket.join(socketRoom);
        socket.data.joinedRooms.add(roomId);

        const history = await ChatMessage.find({ roomId })
          .sort({ createdAt: -1 })
          .limit(50)
          .lean();
        socket.emit('chat:history', history.reverse());

        socket.to(socketRoom).emit('room:user-joined', {
          nickname: socket.user.nickname,
          userId: socket.user.id
        });
        acknowledge({ ok: true, room: { id: roomId, name: room.roomName || room.name } });
      } catch (error) {
        console.error('[Socket.IO] Ошибка входа в комнату:', error.message);
        acknowledge({ ok: false, error: 'Не удалось подключиться к чату' });
      }
    });

    socket.on('chat:leave', (payload = {}) => {
      const roomId = String(payload.roomId || '');
      if (!socket.data.joinedRooms.has(roomId)) return;
      const socketRoom = `game-room:${roomId}`;
      socket.to(socketRoom).emit('room:user-left', { nickname: socket.user.nickname });
      socket.leave(socketRoom);
      socket.data.joinedRooms.delete(roomId);
    });

    socket.on('chat:send', async (payload = {}, acknowledge = () => {}) => {
      try {
        const roomId = String(payload.roomId || '');
        const text = String(payload.text || '').trim();
        if (!socket.data.joinedRooms.has(roomId)) {
          return acknowledge({ ok: false, error: 'Сначала войдите в чат комнаты' });
        }
        if (!text) return acknowledge({ ok: false, error: 'Сообщение не может быть пустым' });
        if (text.length > MAX_MESSAGE_LENGTH) {
          return acknowledge({ ok: false, error: `Максимальная длина сообщения — ${MAX_MESSAGE_LENGTH} символов` });
        }

        const now = Date.now();
        if (now - socket.data.rate.startedAt > RATE_WINDOW_MS) {
          socket.data.rate = { startedAt: now, count: 0 };
        }
        socket.data.rate.count += 1;
        if (socket.data.rate.count > MAX_MESSAGES_PER_WINDOW) {
          return acknowledge({ ok: false, error: 'Слишком много сообщений. Подождите несколько секунд.' });
        }

        const message = await ChatMessage.create({
          roomId,
          senderId: socket.user.id,
          senderNickname: socket.user.nickname,
          text
        });
        const messageData = {
          id: message.id,
          roomId: message.roomId,
          senderId: message.senderId,
          senderNickname: message.senderNickname,
          text: message.text,
          createdAt: message.createdAt
        };
        io.to(`game-room:${roomId}`).emit('chat:message', messageData);
        acknowledge({ ok: true, messageId: message.id });
      } catch (error) {
        console.error('[Socket.IO] Ошибка отправки сообщения:', error.message);
        acknowledge({ ok: false, error: 'Не удалось отправить сообщение' });
      }
    });

    socket.on('chat:typing', (payload = {}) => {
      const roomId = String(payload.roomId || '');
      if (!socket.data.joinedRooms.has(roomId)) return;
      socket.to(`game-room:${roomId}`).emit('chat:typing', {
        nickname: socket.user.nickname,
        isTyping: Boolean(payload.isTyping)
      });
    });

    socket.on('disconnect', (reason) => {
      for (const roomId of socket.data.joinedRooms) {
        socket.to(`game-room:${roomId}`).emit('room:user-left', {
          nickname: socket.user.nickname
        });
      }
      console.log(`[Socket.IO] ${socket.user.nickname} отключился: ${reason}`);
    });
  });
}

module.exports = registerChatSocket;

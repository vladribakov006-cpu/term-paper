const Room = require('../models/Room');
const { createPlayer, applyInput, tickPlayer, attackFor, addGarbage, publicPlayer } = require('../game/engine');

const matches = new Map();
const WAIT_FOR_BOT_MS = 10000;
const MATCH_MS = 180000;

function snapshot(match) {
  return {
    roomId: match.roomId, status: match.status,
    remainingMs: Math.max(0, MATCH_MS - (Date.now() - match.startedAt)),
    players: [...match.players.values()].map(publicPlayer),
    winnerId: match.winnerId || null,
    message: match.message || ''
  };
}
function broadcast(io, match) { io.to(`game-room:${match.roomId}`).emit('game:state', snapshot(match)); }
function finish(io, match, winnerId, message) {
  if (match.status === 'finished') return;
  match.status = 'finished'; match.winnerId = winnerId; match.message = message;
  clearInterval(match.loop); clearTimeout(match.botTimer);
  broadcast(io, match);
  io.to(`game-room:${match.roomId}`).emit('game:over', { winnerId, message, result: snapshot(match) });
}
function start(io, match) {
  if (match.status !== 'waiting' || match.players.size < 2) return;
  match.status = 'playing'; match.startedAt = Date.now();
  io.to(`game-room:${match.roomId}`).emit('game:started', { durationMs: MATCH_MS });
  match.loop = setInterval(() => {
    if (match.status !== 'playing') return;
    const players = [...match.players.values()];
    for (const player of players) {
      const cleared = tickPlayer(player, 50);
      if (cleared > 0) {
        const opponent = players.find((p) => p.id !== player.id && p.alive);
        if (opponent) {
          const attack = attackFor(cleared);
          if (attack) addGarbage(opponent, attack);
        }
      }
    }
    const alive = players.filter((p) => p.alive);
    if (alive.length <= 1) finish(io, match, alive[0]?.id || null, alive[0] ? `${alive[0].nickname} победил!` : 'Ничья: оба поля заполнены');
    else if (Date.now() - match.startedAt >= MATCH_MS) {
      const sorted = [...players].sort((a, b) => b.score - a.score);
      finish(io, match, sorted[0].score === sorted[1].score ? null : sorted[0].id, sorted[0].score === sorted[1].score ? 'Время вышло — ничья' : `Время вышло — победил ${sorted[0].nickname}`);
    } else broadcast(io, match);
  }, 50);
}
function addBot(io, match) {
  if (match.status !== 'waiting' || match.players.size !== 1) return;
  const bot = createPlayer('bot', 'Tetris Bot', true);
  match.players.set(bot.id, bot);
  start(io, match);
  match.botLoop = setInterval(() => {
    if (match.status !== 'playing') return clearInterval(match.botLoop);
    const piece = match.players.get('bot');
    if (!piece?.alive) return;
    // Lightweight heuristic: choose a random legal horizontal target and drop.
    if (Math.random() < 0.18) applyInput(piece, 'rotate');
    if (Math.random() < 0.35) applyInput(piece, Math.random() < 0.5 ? 'left' : 'right');
    if (Math.random() < 0.08) {
      const cleared = applyInput(piece, 'hardDrop');
      if (cleared > 0) {
        const human = [...match.players.values()].find((p) => p.id !== piece.id && p.alive);
        if (human) addGarbage(human, attackFor(cleared));
      }
    }
  }, 180);
}

function registerGameSocket(io) {
  io.on('connection', (socket) => {
    socket.on('game:join', async ({ roomId } = {}, ack = () => {}) => {
      try {
        if (!/^[a-f\d]{24}$/i.test(String(roomId || ''))) return ack({ ok: false, error: 'Некорректный ID комнаты' });
        const room = await Room.findById(roomId);
        if (!room) return ack({ ok: false, error: 'Комната не найдена' });
        const alreadyInRoom = room.players.some((player) => player.nickname === socket.user.nickname);
        if (!alreadyInRoom) {
          if (room.players.length >= room.maxPlayers) return ack({ ok: false, error: 'В комнате нет свободных мест' });
          room.players.push({ nickname: socket.user.nickname, score: 0, isReady: true });
          room.currentPlayers = room.players.length;
          await room.save();
        }
        let match = matches.get(String(roomId));
        if (!match || match.status === 'finished') {
          match = { roomId: String(roomId), status: 'waiting', players: new Map(), startedAt: 0, loop: null, botTimer: null, botLoop: null };
          matches.set(String(roomId), match);
        }
        if (!match.players.has(String(socket.user.id))) {
          if (match.status !== 'waiting') return ack({ ok: false, error: 'Матч уже начался. Дождитесь следующего раунда.' });
          if (match.players.size >= 2) return ack({ ok: false, error: 'В матче уже есть два игрока' });
          const player = createPlayer(String(socket.user.id), socket.user.nickname);
          match.players.set(player.id, player);
        }
        socket.join(`game-room:${roomId}`);
        socket.data.gameRoomId = String(roomId);
        if (match.players.size === 1) {
          clearTimeout(match.botTimer);
          match.botTimer = setTimeout(() => addBot(io, match), WAIT_FOR_BOT_MS);
        } else {
          clearTimeout(match.botTimer);
          start(io, match);
        }
        ack({ ok: true, state: snapshot(match), waitingForOpponent: match.players.size === 1 });
        broadcast(io, match);
      } catch (error) {
        console.error('[Game] join error:', error.message);
        ack({ ok: false, error: 'Не удалось войти в матч' });
      }
    });
    socket.on('game:input', ({ action } = {}, ack = () => {}) => {
      const now = Date.now();
      if (socket.data.lastGameInput && now - socket.data.lastGameInput < 35) return ack({ ok: false, error: 'Слишком частые команды' });
      socket.data.lastGameInput = now;
      const match = matches.get(socket.data.gameRoomId);
      const player = match?.players.get(String(socket.user.id));
      if (!match || match.status !== 'playing' || !player) return ack({ ok: false, error: 'Матч не запущен' });
      if (!['left', 'right', 'rotate', 'softDrop', 'hardDrop'].includes(action)) return ack({ ok: false, error: 'Неизвестная команда' });
      const cleared = applyInput(player, action);
      if (cleared > 0) {
        const opponent = [...match.players.values()].find((p) => p.id !== player.id && p.alive);
        if (opponent) addGarbage(opponent, attackFor(cleared));
      }
      broadcast(io, match);
      ack({ ok: true });
    });
    socket.on('game:leave', () => {
      const roomId = socket.data.gameRoomId;
      socket.leave(`game-room:${roomId}`);
      socket.data.gameRoomId = null;
    });
    socket.on('disconnect', () => {
      // A disconnected player remains in the current match briefly; the server keeps its board alive.
    });
  });
}
module.exports = registerGameSocket;

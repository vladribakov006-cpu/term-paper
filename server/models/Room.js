const mongoose = require('mongoose');
const playerSchema = new mongoose.Schema({
  nickname: { type: String, required: true, trim: true, maxlength: 24 },
  score: { type: Number, default: 0, min: 0 },
  isReady: { type: Boolean, default: false },
  joinedAt: { type: Date, default: Date.now }
});
const settingsSchema = new mongoose.Schema({
  boardWidth: { type: Number, default: 10, min: 4, max: 30 },
  boardHeight: { type: Number, default: 20, min: 10, max: 50 },
  speed: { type: Number, default: 1, min: 1, max: 10 },
  allowSpectators: { type: Boolean, default: true }
}, { _id: false });
const roomSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 70 },
  roomName: { type: String, required: true, trim: true, maxlength: 40 },
  ownerId: { type: Number, required: true, index: true },
  ownerNickname: { type: String, required: true, trim: true, maxlength: 24 },
  maxPlayers: { type: Number, default: 4, min: 2, max: 8 },
  currentPlayers: { type: Number, default: 1, min: 0 },
  mode: { type: String, enum: ['classic', 'competitive', 'duel'], default: 'classic' },
  status: { type: String, enum: ['waiting', 'active', 'full'], default: 'waiting' },
  description: { type: String, default: '', maxlength: 160 },
  players: { type: [playerSchema], default: [] },
  settings: { type: settingsSchema, default: () => ({}) },
  tags: { type: [String], default: [] }
}, { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { ret.id = ret._id.toString(); delete ret._id; delete ret.__v; return ret; } } });
roomSchema.index({ name: 'text', description: 'text' });
roomSchema.pre('validate', function(next) {
  if (this.currentPlayers > this.maxPlayers) this.invalidate('currentPlayers', 'Игроков больше, чем мест');
  if (this.players.length > this.maxPlayers) this.invalidate('players', 'Участников больше лимита комнаты');
  next();
});
module.exports = mongoose.model('Room', roomSchema);

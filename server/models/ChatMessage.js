const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({
  roomId: { type: String, required: true, index: true },
  senderId: { type: Number, required: true, index: true },
  senderNickname: { type: String, required: true, trim: true, maxlength: 24 },
  text: { type: String, required: true, trim: true, maxlength: 500 }
}, { timestamps: true });

chatMessageSchema.index({ roomId: 1, createdAt: -1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);

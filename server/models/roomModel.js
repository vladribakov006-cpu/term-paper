// server/models/roomModel.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Room = sequelize.define('Room', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  maxPlayers: {
    type: DataTypes.INTEGER,
    defaultValue: 2,
    field: 'maxPlayers'
  },
  currentPlayers: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
    field: 'currentPlayers'
  },
  mode: {
    type: DataTypes.STRING,
    defaultValue: 'classic'
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'waiting'
  }
}, {
  tableName: 'Rooms', // Имя таблицы в Neon
  timestamps: true    // createdAt и updatedAt
});

module.exports = Room;
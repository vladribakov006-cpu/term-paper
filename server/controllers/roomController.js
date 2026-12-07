
const mongoose = require('mongoose');
const Room = require('../models/Room');

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isRoomOwner = (room, user) =>
  String(room.ownerId) === String(user.id);

// Получить все комнаты
exports.getAllRooms = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 50)
    );

    const filter = {};

    if (req.query.search) {
      const search = escapeRegex(req.query.search);

      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { roomName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { ownerNickname: { $regex: search, $options: 'i' } }
      ];
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const [data, totalItems] = await Promise.all([
      Room.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),

      Room.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data,
      pagination: {
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        currentPage: page,
        limit
      }
    });
  } catch (error) {
    next(error);
  }
};

// Получить комнату по ID
exports.getRoomById = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: 'Некорректный ID комнаты'
      });
    }

    const room = await Room.findById(req.params.id);

    if (!room) {
      return res.status(404).json({
        success: false,
        error: 'Комната не найдена'
      });
    }

    return res.json({
      success: true,
      data: room
    });
  } catch (error) {
    next(error);
  }
};

// Создать комнату
exports.createRoom = async (req, res, next) => {
  try {
    const roomName = String(req.body.name || '').trim();

    if (!roomName) {
      return res.status(400).json({
        success: false,
        error: 'Укажите название комнаты'
      });
    }

    if (roomName.length > 40) {
      return res.status(400).json({
        success: false,
        error: 'Название комнаты не должно превышать 40 символов'
      });
    }

    // Никнейм и ID берём только из авторизованного пользователя
    const username = req.user.username;

    if (!username) {
      return res.status(400).json({
        success: false,
        error: 'У вашего аккаунта не указан username'
      });
    }

    const room = await Room.create({
      roomName,
      name: `${roomName} by ${username}`,
      ownerId: req.user.id,
      ownerNickname: username,

      maxPlayers: req.body.maxPlayers || 4,
      currentPlayers: 1,

      mode: req.body.mode || 'classic',
      status: 'waiting',
      description: req.body.description || '',

      players: [
        {
          nickname: username,
          score: 0,
          isReady: true
        }
      ],

      settings: req.body.settings,
      tags: req.body.tags || []
    });

    return res.status(201).json({
      success: true,
      message: 'Комната создана',
      data: room
    });
  } catch (error) {
    next(error);
  }
};

// Обновить комнату
exports.updateRoom = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: 'Некорректный ID комнаты'
      });
    }

    const room = await Room.findById(req.params.id);

    if (!room) {
      return res.status(404).json({
        success: false,
        error: 'Комната не найдена'
      });
    }

    if (!isRoomOwner(room, req.user)) {
      return res.status(403).json({
        success: false,
        error: 'Изменять комнату может только её создатель'
      });
    }

    const allowedFields = [
      'name',
      'maxPlayers',
      'mode',
      'status',
      'description',
      'settings',
      'tags'
    ];

    for (const key of allowedFields) {
      if (!Object.prototype.hasOwnProperty.call(req.body, key)) {
        continue;
      }

      if (key === 'name') {
        const newName = String(req.body.name).trim();

        if (!newName || newName.length > 40) {
          return res.status(400).json({
            success: false,
            error: 'Название комнаты должно содержать от 1 до 40 символов'
          });
        }

        room.roomName = newName;
      } else {
        room[key] = req.body[key];
      }
    }

    // Автор не меняется при редактировании
    room.name = `${room.roomName} by ${room.ownerNickname}`;

    await room.save();

    return res.json({
      success: true,
      message: 'Комната обновлена',
      data: room
    });
  } catch (error) {
    next(error);
  }
};

// Удалить комнату
exports.deleteRoom = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: 'Некорректный ID комнаты'
      });
    }

    const room = await Room.findById(req.params.id);

    if (!room) {
      return res.status(404).json({
        success: false,
        error: 'Комната не найдена'
      });
    }

    if (!isRoomOwner(room, req.user)) {
      return res.status(403).json({
        success: false,
        error: 'Удалять комнату может только её создатель'
      });
    }

    await room.deleteOne();

    return res.json({
      success: true,
      message: 'Комната удалена'
    });
  } catch (error) {
    next(error);
  }
};


const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const User = require('../models/userModel');

const makeToken = (user) =>
  jwt.sign(
    { id: user.id },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

// В базе используется username, но наружу тоже возвращаем username
const publicUser = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email
});

exports.register = async (req, res, next) => {
  try {
    // Поддерживаем оба названия поля от frontend
    const username = String(
      req.body.username || req.body.nickname || ''
    ).trim();

    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    const password = String(req.body.password || '');

    if (username.length < 3 || username.length > 24) {
      return res.status(400).json({
        success: false,
        error: 'Никнейм должен содержать от 3 до 24 символов'
      });
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'Введите корректный email'
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Пароль должен содержать минимум 8 символов'
      });
    }

    // Проверяем занятость email и username
    const exists = await User.findOne({
      where: {
        [Op.or]: [
          { email },
          { username }
        ]
      }
    });

    if (exists) {
      return res.status(409).json({
        success: false,
        error: 'Такой email или никнейм уже занят'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Сохраняем никнейм именно в username
    const user = await User.create({
      username,
      email,
      passwordHash
    });

    return res.status(201).json({
      success: true,
      token: makeToken(user),
      user: publicUser(user)
    });

  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        success: false,
        error: 'Email или никнейм уже занят'
      });
    }

    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    const password = String(req.body.password || '');

    const user = await User.findOne({
      where: { email }
    });

    if (
      !user ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      return res.status(401).json({
        success: false,
        error: 'Неверный email или пароль'
      });
    }

    return res.json({
      success: true,
      token: makeToken(user),
      user: publicUser(user)
    });

  } catch (error) {
    next(error);
  }
};

exports.me = (req, res) => {
  return res.json({
    success: true,
    user: publicUser(req.user)
  });
};

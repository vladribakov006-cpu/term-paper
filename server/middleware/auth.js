
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');

module.exports = async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';

    const token = header.startsWith('Bearer ')
      ? header.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Сначала войдите в аккаунт'
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET не настроен');
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findByPk(payload.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Пользователь не найден'
      });
    }

    // Авторизованный пользователь доступен следующим обработчикам
    req.user = user;

    next();

  } catch (error) {
    console.error('Ошибка авторизации:', error.message);

    return res.status(401).json({
      success: false,
      error: 'Сессия истекла или недействительна. Войдите снова'
    });
  }
};

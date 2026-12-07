// Единый обработчик ошибок Express, Sequelize и Mongoose.
const errorHandler = (err, req, res, next) => {
  console.error('[API error]:', err.message);
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Внутренняя ошибка сервера';
  if (err.name === 'ValidationError') statusCode = 400;
  if (err.name === 'CastError') { statusCode = 400; message = 'Некорректный формат данных'; }
  if (err.code === 11000) { statusCode = 409; message = 'Такое значение уже существует'; }
  if (err.name === 'SequelizeValidationError') statusCode = 400;
  res.status(statusCode).json({ success: false, error: message });
};
module.exports = errorHandler;

require('dotenv').config();
const mongoose = require('mongoose');
async function connectMongo() {
  if (!process.env.MONGO_URI) throw new Error('Не задан MONGO_URI в server/.env');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB подключена: ${mongoose.connection.name}`);
}
module.exports = connectMongo;

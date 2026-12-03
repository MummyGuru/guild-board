'use strict';

// Практическая работа «Гильдия приключений».
// REST API «Доска контрактов» на Node.js + Express.
// Данные хранятся в JSON-файле и переживают перезапуск сервера.

const express = require('express');
const cors = require('cors');
const db = require('./db');
const contractsRouter = require('./routes/contracts');
const statsRouter = require('./routes/stats');

const PORT = process.env.PORT || 3000;

// Загружаем данные с диска до начала работы.
db.load();

const app = express();

// CORS нужен, чтобы Angular (localhost:4200) мог обращаться к API (localhost:3000).
app.use(cors());
app.use(express.json());

// Справочный маршрут.
app.get('/', (req, res) => {
  res.json({
    name: 'API «Доска контрактов» гильдии приключений',
    endpoints: [
      'GET    /contracts            — список контрактов (?status=доступен|выполняется|выполнен)',
      'GET    /contracts/:id        — контракт по ID',
      'POST   /contracts            — создать контракт (статус «доступен»)',
      'PUT    /contracts/:id        — изменить название/описание/сложность/награду',
      'POST   /contracts/:id/accept   — принять контракт в работу',
      'POST   /contracts/:id/complete — завершить контракт',
      'POST   /contracts/:id/cancel   — вернуть контракт в доступные',
      'DELETE /contracts/:id        — удалить доступный контракт',
      'GET    /stats                — статистика гильдии',
    ],
  });
});

app.use('/contracts', contractsRouter);
app.use('/stats', statsRouter);

// Все остальные маршруты — 404.
app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});

// Централизованная обработка ошибок (например, некорректный JSON в теле запроса).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Тело запроса содержит некорректный JSON' });
  }
  console.error('Ошибка сервера:', err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

app.listen(PORT, () => {
  console.log(`Сервер «Доска контрактов» запущен: http://localhost:${PORT}`);
});

'use strict';

// Маршрут статистики гильдии: GET /stats.

const express = require('express');
const db = require('../db');
const { STATUSES } = require('../validation');

const router = express.Router();

router.get('/', (req, res) => {
  const contracts = db.getContracts();

  // Число контрактов в каждом статусе.
  const byStatus = {};
  for (const status of STATUSES) byStatus[status] = 0;
  for (const contract of contracts) {
    if (byStatus[contract.status] !== undefined) byStatus[contract.status] += 1;
  }

  // Сумма наград только за выполненные контракты.
  const completedReward = contracts
    .filter((c) => c.status === 'выполнен')
    .reduce((sum, c) => sum + c.reward, 0);

  // Контракт с наибольшей наградой (первый найденный при равных наградах).
  let topContract = null;
  for (const contract of contracts) {
    if (!topContract || contract.reward > topContract.reward) {
      topContract = contract;
    }
  }

  res.json({
    total: contracts.length,
    byStatus,
    completedReward,
    topContract,
  });
});

module.exports = router;

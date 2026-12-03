'use strict';

// Маршруты для работы с контрактами: /contracts и /contracts/:id/...

const express = require('express');
const db = require('../db');
const { STATUSES, validateContractFields, parseId } = require('../validation');

const router = express.Router();

/**
 * Вспомогательная функция: находит контракт по ID из адреса.
 * При ошибке отправляет ответ и возвращает null (парсер ID: 400, не найден: 404).
 */
function findContractOrRespond(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: 'ID контракта должен быть целым положительным числом' });
    return null;
  }
  const contract = db.findContract(id);
  if (!contract) {
    res.status(404).json({ error: `Контракт с ID ${id} не найден` });
    return null;
  }
  return contract;
}

// GET /contracts — список контрактов (с фильтром ?status=...).
router.get('/', (req, res) => {
  const status = req.query.status;
  let contracts = db.getContracts();

  if (status !== undefined) {
    if (!STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Неизвестный статус: допустимые значения — ${STATUSES.join(', ')}`,
      });
    }
    contracts = contracts.filter((c) => c.status === status);
  }

  res.json(contracts);
});

// POST /contracts — создать контракт (статус всегда «доступен»).
router.post('/', (req, res) => {
  const { valid, errors, fields } = validateContractFields(req.body, { partial: false });
  if (!valid) {
    return res.status(400).json({ error: 'Некорректные данные контракта', details: errors });
  }
  const contract = db.addContract({ ...fields, status: 'доступен' });
  res.status(201).json(contract);
});

// GET /contracts/:id — получить один контракт.
router.get('/:id', (req, res) => {
  const contract = findContractOrRespond(req, res);
  if (!contract) return;
  res.json(contract);
});

// PUT /contracts/:id — изменить название, описание, сложность или награду.
router.put('/:id', (req, res) => {
  const contract = findContractOrRespond(req, res);
  if (!contract) return;

  if (contract.status === 'выполнен') {
    return res.status(409).json({ error: 'Выполненный контракт нельзя изменить' });
  }

  const { valid, errors, fields } = validateContractFields(req.body, { partial: true });
  if (!valid) {
    return res.status(400).json({ error: 'Некорректные данные контракта', details: errors });
  }

  Object.assign(contract, fields);
  db.saveChanges();
  res.json(contract);
});

// POST /contracts/:id/accept — принять доступный контракт в работу.
router.post('/:id/accept', (req, res) => {
  const contract = findContractOrRespond(req, res);
  if (!contract) return;

  if (contract.status === 'выполняется') {
    return res.status(409).json({ error: 'Контракт уже выполняется' });
  }
  if (contract.status === 'выполнен') {
    return res.status(409).json({ error: 'Выполненный контракт нельзя принять повторно' });
  }

  contract.status = 'выполняется';
  db.saveChanges();
  res.json(contract);
});

// POST /contracts/:id/complete — завершить принятый контракт.
router.post('/:id/complete', (req, res) => {
  const contract = findContractOrRespond(req, res);
  if (!contract) return;

  if (contract.status === 'доступен') {
    return res.status(409).json({ error: 'Нельзя завершить контракт, который ещё не принят в работу' });
  }
  if (contract.status === 'выполнен') {
    return res.status(409).json({ error: 'Контракт уже выполнен, награда начислена повторно быть не может' });
  }

  contract.status = 'выполнен';
  contract.completedAt = new Date().toISOString();
  db.saveChanges();
  res.json(contract);
});

// POST /contracts/:id/cancel — вернуть контракт из работы в доступные.
router.post('/:id/cancel', (req, res) => {
  const contract = findContractOrRespond(req, res);
  if (!contract) return;

  if (contract.status === 'доступен') {
    return res.status(409).json({ error: 'Контракт и так доступен, отменять нечего' });
  }
  if (contract.status === 'выполнен') {
    return res.status(409).json({ error: 'Выполненный контракт нельзя отменить' });
  }

  contract.status = 'доступен';
  db.saveChanges();
  res.json(contract);
});

// DELETE /contracts/:id — удалить доступный контракт.
router.delete('/:id', (req, res) => {
  const contract = findContractOrRespond(req, res);
  if (!contract) return;

  if (contract.status === 'выполняется') {
    return res.status(409).json({ error: 'Нельзя удалить контракт, который выполняется. Сначала отмените его' });
  }
  if (contract.status === 'выполнен') {
    return res.status(409).json({ error: 'Выполненный контракт нельзя удалить' });
  }

  db.removeContract(contract.id);
  res.json({ message: `Контракт с ID ${contract.id} удалён` });
});

module.exports = router;

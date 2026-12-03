'use strict';

// Модуль хранения данных.
// Все контракты хранятся в JSON-файле (data/contracts.json),
// поэтому данные не теряются после перезапуска сервера.

const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data', 'contracts.json');

// Внутреннее состояние: { nextId: number, contracts: Array<Contract> }
let state = { nextId: 1, contracts: [] };

// Загрузить данные с диска (при первом запуске создаётся пустой файл).
function load() {
  if (!fs.existsSync(DATA_FILE)) {
    state = { nextId: 1, contracts: [] };
    save();
    return;
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.contracts)) {
    throw new Error('Файл данных повреждён: ожидается массив contracts');
  }
  state = {
    nextId: Number(parsed.nextId) || 1,
    contracts: parsed.contracts,
  };
}

// Сохранить текущее состояние на диск.
function save() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function getContracts() {
  return state.contracts;
}

function findContract(id) {
  return state.contracts.find((c) => c.id === id);
}

// Добавить контракт; ID присваивается автоматически.
function addContract(fields) {
  const contract = { id: state.nextId, ...fields };
  state.nextId += 1;
  state.contracts.push(contract);
  save();
  return contract;
}

// Сохранить изменения существующего контракта (объект уже изменён по ссылке).
function saveChanges() {
  save();
}

function removeContract(id) {
  const index = state.contracts.findIndex((c) => c.id === id);
  if (index === -1) return false;
  state.contracts.splice(index, 1);
  save();
  return true;
}

module.exports = { load, save, getContracts, findContract, addContract, saveChanges, removeContract };

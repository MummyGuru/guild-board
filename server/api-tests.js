'use strict';

// Автотесты REST API «Доска контрактов» (практическая работа «Гильдия приключений»).
// Скрипт сам запускает сервер, прогоняет все маршруты (успех + ошибки),
// проверяет переходы статусов, /stats и сохранность данных после перезапуска.

const { spawn } = require('child_process');
const path = require('path');

const SERVER_DIR = __dirname;
const BASE_URL = 'http://localhost:3000';

let serverProcess = null;
let passed = 0;
let failed = 0;

function log(msg) {
  console.log(msg);
}

function startServer() {
  serverProcess = spawn('node', ['server.js'], { cwd: SERVER_DIR, stdio: ['ignore', 'pipe', 'pipe'] });
  serverProcess.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`));
  serverProcess.stderr.on('data', (d) => process.stderr.write(`[server:err] ${d}`));
}

function stopServer() {
  return new Promise((resolve) => {
    if (!serverProcess) return resolve();
    serverProcess.on('exit', () => resolve());
    serverProcess.kill('SIGINT');
    setTimeout(() => { try { serverProcess.kill('SIGKILL'); } catch {} resolve(); }, 2000);
  });
}

async function waitUntilUp() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`${BASE_URL}/stats`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Сервер не поднялся за 10 секунд');
}

async function http(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(`${BASE_URL}${encodeURI(path)}`, options);
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

function check(name, cond, extra) {
  if (cond) {
    passed++;
    log(`  PASS  ${name}`);
  } else {
    failed++;
    log(`  FAIL  ${name}${extra ? ' | ' + extra : ''}`);
  }
}

async function main() {
  log('=== Запуск сервера ===');
  startServer();
  await waitUntilUp();

  // ---------- GET-маршруты ----------
  log('\n=== GET /contracts ===');
  let r = await http('GET', '/contracts');
  check('GET /contracts → 200', r.status === 200, `получено ${r.status}`);
  check('изначально 8 контрактов', Array.isArray(r.json) && r.json.length === 8, `фактически ${r.json && r.json.length}`);
  check('у всех контрактов есть id/title/description/difficulty/reward/status',
    Array.isArray(r.json) && r.json.every((c) => c.id && c.title && c.description && c.difficulty && c.reward && c.status));

  r = await http('GET', '/contracts/1');
  check('GET /contracts/1 → 200', r.status === 200, `получено ${r.status}`);
  check('контракт 1 — «Крысы в подвале таверны»', r.json && r.json.title === 'Крысы в подвале таверны');

  r = await http('GET', '/contracts/999');
  check('GET /contracts/999 → 404 (нет такого ID)', r.status === 404, `получено ${r.status}`);

  r = await http('GET', '/contracts/abc');
  check('GET /contracts/abc → 400 (неверный ID)', r.status === 400, `получено ${r.status}`);

  log('\n=== GET /contracts?status=... ===');
  for (const [status, expectedCount] of [['доступен', 6], ['выполняется', 1], ['выполнен', 1]]) {
    r = await http('GET', `/contracts?status=${status}`);
    check(`фильтр ?status=${status} → 200, ${expectedCount} шт.`, r.status === 200 && r.json.length === expectedCount,
      `получено ${r.status}, ${r.json && r.json.length}`);
  }
  r = await http('GET', '/contracts?status=banana');
  check('фильтр ?status=banana → 400', r.status === 400, `получено ${r.status}`);

  // ---------- POST: создание и валидация ----------
  log('\n=== POST /contracts (создание и проверки ввода) ===');
  r = await http('POST', '/contracts', { title: 'Сбор трав для алхимика', description: 'Собрать 20 пучков лунной травы', difficulty: 1, reward: 60 });
  check('POST корректного контракта → 201', r.status === 201, `получено ${r.status}`);
  check('новый контракт получил id=9', r.json && r.json.id === 9, JSON.stringify(r.json));
  check('новый контракт в статусе «доступен»', r.json && r.json.status === 'доступен');

  for (const [label, body] of [
    ['пустое название', { title: '   ', description: 'x', difficulty: 1, reward: 10 }],
    ['нет названия', { description: 'x', difficulty: 1, reward: 10 }],
    ['сложность 6', { title: 'T', difficulty: 6, reward: 10 }],
    ['сложность 0', { title: 'T', difficulty: 0, reward: 10 }],
    ['сложность 2.5 (не целое)', { title: 'T', difficulty: 2.5, reward: 10 }],
    ['сложность «3» (строка)', { title: 'T', difficulty: '3', reward: 10 }],
    ['награда 0', { title: 'T', difficulty: 2, reward: 0 }],
    ['награда -5', { title: 'T', difficulty: 2, reward: -5 }],
    ['награда «abc»', { title: 'T', difficulty: 2, reward: 'abc' }],
    ['нет награды', { title: 'T', difficulty: 2 }],
    ['пустое тело', {}],
  ]) {
    r = await http('POST', '/contracts', body);
    check(`POST ${label} → 400`, r.status === 400, `получено ${r.status} ${JSON.stringify(r.json)}`);
  }
  r = await http('POST', '/contracts', '{ это не json ');
  check('POST некорректный JSON → 400', r.status === 400, `получено ${r.status}`);

  // ---------- PUT: изменение ----------
  log('\n=== PUT /contracts/:id (изменение) ===');
  r = await http('PUT', '/contracts/9', { title: 'Сбор редких трав для алхимика', reward: 80 });
  check('PUT изменяет название и награду → 200', r.status === 200 && r.json.title === 'Сбор редких трав для алхимика' && r.json.reward === 80, `получено ${r.status}`);
  r = await http('PUT', '/contracts/9', { status: 'выполнен' });
  check('PUT со сменой статуса → 400 (статус меняется только служебными маршрутами)', r.status === 400, `получено ${r.status}`);
  r = await http('PUT', '/contracts/9', { difficulty: 99 });
  check('PUT сложность 99 → 400', r.status === 400, `получено ${r.status}`);
  r = await http('PUT', '/contracts/9', {});
  check('PUT без полей → 400', r.status === 400, `получено ${r.status}`);
  r = await http('PUT', '/contracts/8', { title: 'Попытка изменить выполненный' });
  check('PUT выполненного контракта → 409', r.status === 409, `получено ${r.status}`);
  r = await http('PUT', '/contracts/999', { title: 'X' });
  check('PUT несуществующего ID → 404', r.status === 404, `получено ${r.status}`);

  // ---------- Переходы статусов ----------
  log('\n=== Принять / завершить / отменить ===');
  r = await http('POST', '/contracts/8/accept');
  check('accept выполненного → 409', r.status === 409, `получено ${r.status}`);

  r = await http('POST', '/contracts/1/complete');
  check('complete доступного (ещё не принят) → 409', r.status === 409, `получено ${r.status}`);

  r = await http('POST', '/contracts/1/cancel');
  check('cancel доступного → 409', r.status === 409, `получено ${r.status}`);

  r = await http('POST', '/contracts/9/accept');
  check('accept доступного → 200, статус «выполняется»', r.status === 200 && r.json.status === 'выполняется', `получено ${r.status}`);
  r = await http('POST', '/contracts/9/accept');
  check('accept выполняющегося повторно → 409', r.status === 409, `получено ${r.status}`);

  r = await http('POST', '/contracts/9/complete');
  check('complete выполняющегося → 200, статус «выполнен», есть completedAt',
    r.status === 200 && r.json.status === 'выполнен' && !!r.json.completedAt, `получено ${r.status}`);

  r = await http('POST', '/contracts/9/complete');
  check('complete выполненного повторно → 409 (награда не начисляется дважды)', r.status === 409, `получено ${r.status}`);

  r = await http('PUT', '/contracts/9', { reward: 999999 });
  check('PUT выполненного (id=9) → 409', r.status === 409, `получено ${r.status}`);

  r = await http('POST', '/contracts/9/cancel');
  check('cancel выполненного → 409', r.status === 409, `получено ${r.status}`);

  // цикл: принять → отменить → снова доступен
  r = await http('POST', '/contracts', { title: 'Тест отмены', description: 'временный', difficulty: 1, reward: 75 });
  const tempId = r.json.id;
  await http('POST', `/contracts/${tempId}/accept`);
  r = await http('POST', `/contracts/${tempId}/cancel`);
  check('cancel выполняющегося → 200, снова «доступен»', r.status === 200 && r.json.status === 'доступен', `получено ${r.status}`);
  r = await http('POST', `/contracts/${tempId}/cancel`);
  check('cancel доступного повторно → 409', r.status === 409, `получено ${r.status}`);

  // ---------- DELETE ----------
  log('\n=== DELETE /contracts/:id ===');
  r = await http('DELETE', `/contracts/${tempId}`);
  check('DELETE доступного → 200', r.status === 200, `получено ${r.status}`);
  r = await http('DELETE', `/contracts/${tempId}`);
  check('DELETE удалённого повторно → 404', r.status === 404, `получено ${r.status}`);
  r = await http('DELETE', '/contracts/7');
  check('DELETE выполняющегося → 409', r.status === 409, `получено ${r.status}`);
  r = await http('DELETE', '/contracts/8');
  check('DELETE выполненного → 409', r.status === 409, `получено ${r.status}`);
  r = await http('DELETE', '/contracts/999');
  check('DELETE несуществующего → 404', r.status === 404, `получено ${r.status}`);

  // ---------- /stats ----------
  log('\n=== GET /stats ===');
  const list = (await http('GET', '/contracts')).json;
  const expectedTotal = list.length;
  const expectedByStatus = { 'доступен': 0, 'выполняется': 0, 'выполнен': 0 };
  for (const c of list) expectedByStatus[c.status] += 1;
  const expectedReward = list.filter((c) => c.status === 'выполнен').reduce((s, c) => s + c.reward, 0);
  const expectedTop = list.reduce((top, c) => (!top || c.reward > top.reward ? c : top), null);

  r = await http('GET', '/stats');
  check('/stats → 200', r.status === 200, `получено ${r.status}`);
  check(`total = ${expectedTotal}`, r.json.total === expectedTotal, `фактически ${r.json.total}`);
  check('byStatus совпадает с фактическим', JSON.stringify(r.json.byStatus) === JSON.stringify(expectedByStatus), JSON.stringify(r.json.byStatus));
  check(`completedReward = ${expectedReward} (награда учтена один раз)`, r.json.completedReward === expectedReward, `фактически ${r.json.completedReward}`);
  check('topContract — контракт с наибольшей наградой', r.json.topContract && expectedTop && r.json.topContract.id === expectedTop.id,
    JSON.stringify(r.json.topContract));

  // ---------- Перезапуск сервера ----------
  log('\n=== Перезапуск сервера (сохранность данных) ===');
  await stopServer();
  startServer();
  await waitUntilUp();

  r = await http('GET', '/contracts/9');
  check('после перезапуска контракт 9 на месте', r.status === 200, `получено ${r.status}`);
  check('статус контракта 9 сохранился («выполнен»)', r.json && r.json.status === 'выполнен', JSON.stringify(r.json));
  check('изменённая награда сохранилась (80)', r.json && r.json.reward === 80, JSON.stringify(r.json));
  r = await http('POST', '/contracts', { title: 'Контракт после перезапуска', description: 'проверка nextId', difficulty: 2, reward: 90 });
  check('новый контракт получает следующий ID без дублей', r.status === 201 && r.json.id === 11, `получено id=${r.json && r.json.id}`);
  r = await http('GET', '/stats');
  check('статистика после перезапуска корректна', r.json.total === expectedTotal + 1, `total=${r.json.total}, ожидалось ${expectedTotal + 1}`);

  // ---------- Итог ----------
  log(`\n=== ИТОГ: PASS ${passed}, FAIL ${failed} ===`);
  await stopServer();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (err) => {
  console.error('КРИТИЧЕСКАЯ ОШИБКА ТЕСТОВ:', err);
  await stopServer();
  process.exit(1);
});

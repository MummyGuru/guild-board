'use strict';

// Проверка вводимых данных для контрактов.

// Допустимые статусы контракта.
const STATUSES = ['доступен', 'выполняется', 'выполнен'];

const DIFFICULTY_MIN = 1;
const DIFFICULTY_MAX = 5;
const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;

/**
 * Проверяет одно поле «сложность»: должно быть целое число от 1 до 5.
 * Возвращает текст ошибки или null.
 */
function checkDifficulty(value) {
  if (!Number.isInteger(value)) {
    return 'Сложность должна быть целым числом от 1 до 5';
  }
  if (value < DIFFICULTY_MIN || value > DIFFICULTY_MAX) {
    return `Сложность должна быть в диапазоне ${DIFFICULTY_MIN}–${DIFFICULTY_MAX}`;
  }
  return null;
}

/**
 * Проверяет одно поле «награда»: должно быть положительное число.
 * Возвращает текст ошибки или null.
 */
function checkReward(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 'Награда должна быть числом';
  }
  if (value <= 0) {
    return 'Награда должна быть положительным числом';
  }
  return null;
}

/**
 * Проверяет поля контракта из тела запроса.
 * partial = false — создание (нужны все поля: title, difficulty, reward);
 * partial = true  — изменение (проверяются только переданные поля).
 * Возвращает { valid, errors, fields } — fields содержит только допустимые поля.
 */
function validateContractFields(body, { partial = false } = {}) {
  const errors = [];
  const fields = {};

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { valid: false, errors: ['Тело запроса должно быть JSON-объектом'], fields };
  }

  // Статус и ID нельзя менять напрямую — только через служебные маршруты.
  if ('status' in body) {
    errors.push('Статус изменяется только через /accept, /complete или /cancel');
  }

  // --- Название ---
  if ('title' in body) {
    if (typeof body.title !== 'string' || body.title.trim().length === 0) {
      errors.push('Название не должно быть пустым');
    } else if (body.title.trim().length > MAX_TITLE_LENGTH) {
      errors.push(`Название не должно превышать ${MAX_TITLE_LENGTH} символов`);
    } else {
      fields.title = body.title.trim();
    }
  } else if (!partial) {
    errors.push('Не указано название контракта');
  }

  // --- Описание (необязательное) ---
  if ('description' in body) {
    if (typeof body.description !== 'string') {
      errors.push('Описание должно быть строкой');
    } else if (body.description.trim().length > MAX_DESCRIPTION_LENGTH) {
      errors.push(`Описание не должно превышать ${MAX_DESCRIPTION_LENGTH} символов`);
    } else {
      fields.description = body.description.trim();
    }
  } else if (!partial) {
    fields.description = '';
  }

  // --- Сложность ---
  if ('difficulty' in body) {
    const difficultyError = checkDifficulty(body.difficulty);
    if (difficultyError) {
      errors.push(difficultyError);
    } else {
      fields.difficulty = body.difficulty;
    }
  } else if (!partial) {
    errors.push('Не указана сложность контракта');
  }

  // --- Награда ---
  if ('reward' in body) {
    const rewardError = checkReward(body.reward);
    if (rewardError) {
      errors.push(rewardError);
    } else {
      fields.reward = body.reward;
    }
  } else if (!partial) {
    errors.push('Не указана награда за контракт');
  }

  // При изменении должно быть передано хотя бы одно поле.
  if (partial && Object.keys(fields).length === 0 && errors.length === 0) {
    errors.push('Не передано ни одного поля для изменения');
  }

  return { valid: errors.length === 0, errors, fields };
}

/**
 * Разбирает ID из адреса. Возвращает целое положительное число или null.
 */
function parseId(rawId) {
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) return null;
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = { STATUSES, validateContractFields, parseId };

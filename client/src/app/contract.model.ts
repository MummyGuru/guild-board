// Модель данных «Контракт гильдии» и вспомогательные типы.

// Возможные статусы контракта (совпадают с сервером).
export type ContractStatus = 'доступен' | 'выполняется' | 'выполнен';

export const CONTRACT_STATUSES: ContractStatus[] = ['доступен', 'выполняется', 'выполнен'];

// Контракт так, как его возвращает REST API.
export interface Contract {
  id: number;
  title: string;          // название
  description: string;    // описание
  difficulty: number;     // уровень сложности 1–5
  reward: number;         // награда в монетах
  status: ContractStatus; // текущий статус
  completedAt?: string;   // дата завершения (есть только у выполненных)
}

// Данные формы добавления контракта (тело запроса POST /contracts).
export interface CreateContractData {
  title: string;
  description: string;
  difficulty: number;
  reward: number;
}

// Статистика гильдии (ответ маршрута GET /stats).
export interface GuildStats {
  total: number;
  byStatus: Record<ContractStatus, number>;
  completedReward: number;
  topContract: Contract | null;
}

// Действия над контрактом (кнопки в списке).
export type ContractAction = 'accept' | 'complete' | 'cancel' | 'delete';

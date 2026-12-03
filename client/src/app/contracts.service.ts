// Сервис для работы с REST API «Доска контрактов» (Express, порт 3000).

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Contract, ContractStatus, CreateContractData, GuildStats } from './contract.model';

// Адрес сервера. Сервер запускается командой `npm start` в папке server.
const API_URL = 'http://localhost:3000';

@Injectable({ providedIn: 'root' })
export class ContractsService {
  private readonly http = inject(HttpClient);

  /** Список контрактов. Если передан статус — сервер фильтрует (?status=...). */
  getContracts(status?: ContractStatus): Observable<Contract[]> {
    const options = status ? { params: { status } } : {};
    return this.http.get<Contract[]>(`${API_URL}/contracts`, options);
  }

  /** Статистика гильдии. */
  getStats(): Observable<GuildStats> {
    return this.http.get<GuildStats>(`${API_URL}/stats`);
  }

  /** Создать контракт (сервер присвоит ID и статус «доступен»). */
  createContract(data: CreateContractData): Observable<Contract> {
    return this.http.post<Contract>(`${API_URL}/contracts`, data);
  }

  /** Изменить название, описание, сложность или награду. */
  updateContract(id: number, data: Partial<CreateContractData>): Observable<Contract> {
    return this.http.put<Contract>(`${API_URL}/contracts/${id}`, data);
  }

  /** Принять доступный контракт в работу. */
  acceptContract(id: number): Observable<Contract> {
    return this.http.post<Contract>(`${API_URL}/contracts/${id}/accept`, {});
  }

  /** Завершить выполняющийся контракт (награда зачисляется гильдии). */
  completeContract(id: number): Observable<Contract> {
    return this.http.post<Contract>(`${API_URL}/contracts/${id}/complete`, {});
  }

  /** Вернуть выполняющийся контракт в доступные. */
  cancelContract(id: number): Observable<Contract> {
    return this.http.post<Contract>(`${API_URL}/contracts/${id}/cancel`, {});
  }

  /** Удалить доступный контракт. */
  deleteContract(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${API_URL}/contracts/${id}`);
  }
}

/** Превращает ошибку HTTP в понятное для пользователя сообщение. */
export function getServerErrorMessage(err: HttpErrorResponse): string {
  if (err.status === 0) {
    return 'Нет связи с сервером. Запустите сервер: папка server, команда `npm start`.';
  }
  if (typeof err.error?.error === 'string') {
    return err.error.error; // текст ошибки, который вернул наш API
  }
  return `Ошибка сервера (HTTP ${err.status})`;
}

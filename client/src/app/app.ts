// Корневой компонент «Доска контрактов»: загрузка данных, фильтр, сортировка, действия.

import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Contract, ContractAction, CONTRACT_STATUSES, ContractStatus, GuildStats } from './contract.model';
import { ContractsService, getServerErrorMessage } from './contracts.service';
import { ContractForm } from './contract-form/contract-form';
import { ContractsList } from './contracts-list/contracts-list';
import { StatsBlock } from './stats-block/stats-block';

type StatusFilter = 'все' | ContractStatus;
type SortOption = 'none' | 'difficulty_asc' | 'difficulty_desc' | 'reward_asc' | 'reward_desc';

@Component({
  selector: 'app-root',
  imports: [ContractForm, ContractsList, StatsBlock],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly api = inject(ContractsService);

  protected readonly statuses = CONTRACT_STATUSES;

  // --- Состояние страницы ---
  protected readonly contracts = signal<Contract[]>([]);
  protected readonly stats = signal<GuildStats | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);   // ошибка загрузки списка
  protected readonly actionError = signal<string | null>(null); // ошибка действия/создания
  protected readonly successMessage = signal<string | null>(null);
  protected readonly busyId = signal<number | null>(null);      // контракт, над которым идёт операция

  // --- Фильтр и сортировка ---
  protected readonly statusFilter = signal<StatusFilter>('все');
  protected readonly sortOption = signal<SortOption>('none');

  // Отфильтрованный и отсортированный список (пересчитывается автоматически).
  protected readonly visibleContracts = computed(() => {
    const filtered = this.contracts().filter(
      (c) => this.statusFilter() === 'все' || c.status === this.statusFilter(),
    );
    const sorted = [...filtered];
    switch (this.sortOption()) {
      case 'difficulty_asc': sorted.sort((a, b) => a.difficulty - b.difficulty); break;
      case 'difficulty_desc': sorted.sort((a, b) => b.difficulty - a.difficulty); break;
      case 'reward_asc': sorted.sort((a, b) => a.reward - b.reward); break;
      case 'reward_desc': sorted.sort((a, b) => b.reward - a.reward); break;
    }
    return sorted;
  });

  constructor() {
    this.refresh();
  }

  /** Загружает контракты и статистику с сервера (без перезагрузки страницы). */
  protected refresh(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.api.getContracts().subscribe({
      next: (list) => {
        this.contracts.set(list);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loadError.set(getServerErrorMessage(err));
        this.loading.set(false);
      },
    });

    this.api.getStats().subscribe({
      next: (stats) => this.stats.set(stats),
      error: () => this.stats.set(null),
    });
  }

  /** Форма сообщила: контракт успешно создан. */
  protected onContractCreated(contract: Contract): void {
    this.actionError.set(null);
    this.successMessage.set(`Контракт «${contract.title}» добавлен на доску (ID ${contract.id}).`);
    this.refresh();
  }

  /** Форма сообщила об ошибке создания. */
  protected onFormError(message: string): void {
    this.successMessage.set(null);
    this.actionError.set(`Не удалось создать контракт: ${message}`);
  }

  /** Кнопки «Принять», «Завершить», «Отменить», «Удалить» в списке. */
  protected onContractAction(event: { contract: Contract; action: ContractAction }): void {
    const { contract, action } = event;
    this.busyId.set(contract.id);
    this.actionError.set(null);
    this.successMessage.set(null);

    const request$: Observable<Contract | { message: string }> =
      action === 'accept' ? this.api.acceptContract(contract.id)
      : action === 'complete' ? this.api.completeContract(contract.id)
      : action === 'cancel' ? this.api.cancelContract(contract.id)
      : this.api.deleteContract(contract.id);

    request$.subscribe({
      next: () => {
        this.busyId.set(null);
        const messages: Record<ContractAction, string> = {
          accept: `Контракт «${contract.title}» принят в работу.`,
          complete: `Контракт «${contract.title}» выполнен! Награда ${contract.reward} монет зачислена гильдии.`,
          cancel: `Контракт «${contract.title}» отменён и снова доступен.`,
          delete: `Контракт «${contract.title}» удалён с доски.`,
        };
        this.successMessage.set(messages[action]);
        this.refresh();
      },
      error: (err: HttpErrorResponse) => {
        this.busyId.set(null);
        this.actionError.set(getServerErrorMessage(err));
        this.refresh();
      },
    });
  }
}

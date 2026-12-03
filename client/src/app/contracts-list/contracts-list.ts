// Список контрактов с кнопками действий («Принять», «Завершить», «Отменить», «Удалить»).

import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Contract, ContractAction, ContractStatus } from '../contract.model';

@Component({
  selector: 'app-contracts-list',
  imports: [DatePipe],
  templateUrl: './contracts-list.html',
  styleUrl: './contracts-list.css',
})
export class ContractsList {
  // Контракты для отображения (уже отфильтрованы и отсортированы родителем).
  readonly contracts = input.required<Contract[]>();
  // ID контракта, над которым сейчас выполняется операция (кнопки блокируются).
  readonly busyId = input<number | null>(null);
  // Событие: пользователь нажал кнопку действия.
  readonly action = output<{ contract: Contract; action: ContractAction }>();

  protected do(contract: Contract, action: ContractAction): void {
    this.action.emit({ contract, action });
  }

  /** Сложность в виде звёздочек: ★★★☆☆. */
  protected difficultyStars(difficulty: number): string {
    return '★'.repeat(difficulty) + '☆'.repeat(5 - difficulty);
  }

  /** CSS-класс бейджа по статусу. */
  protected statusClass(status: ContractStatus): string {
    const classes: Record<ContractStatus, string> = {
      'доступен': 'available',
      'выполняется': 'active',
      'выполнен': 'done',
    };
    return classes[status];
  }
}

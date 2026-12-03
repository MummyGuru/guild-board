// Форма добавления нового контракта (POST /contracts).

import { Component, inject, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Contract } from '../contract.model';
import { ContractsService, getServerErrorMessage } from '../contracts.service';

@Component({
  selector: 'app-contract-form',
  imports: [ReactiveFormsModule],
  templateUrl: './contract-form.html',
  styleUrl: './contract-form.css',
})
export class ContractForm {
  private readonly api = inject(ContractsService);
  private readonly fb = inject(NonNullableFormBuilder);

  // События для родительского компонента.
  readonly created = output<Contract>();        // контракт успешно создан
  readonly creationError = output<string>();    // сервер вернул ошибку

  protected readonly submitting = signal(false);      // запрос в процессе
  protected readonly successText = signal<string | null>(null);

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(2000)]],
    difficulty: [3, [Validators.required, Validators.min(1), Validators.max(5)]],
    reward: [10, [Validators.required, Validators.min(1)]],
  });

  protected showError(name: 'title' | 'description' | 'difficulty' | 'reward'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.dirty || control.touched);
  }

  protected submit(): void {
    this.successText.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.api.createContract(this.form.getRawValue()).subscribe({
      next: (contract) => {
        this.submitting.set(false);
        this.form.reset({ title: '', description: '', difficulty: 3, reward: 10 });
        this.successText.set(`Контракт «${contract.title}» добавлен на доску (ID ${contract.id}).`);
        this.created.emit(contract);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.creationError.emit(getServerErrorMessage(err));
      },
    });
  }
}

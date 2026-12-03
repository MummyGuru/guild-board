// Блок статистики гильдии (данные загружаются с маршрута GET /stats).

import { Component, input } from '@angular/core';
import { GuildStats } from '../contract.model';

@Component({
  selector: 'app-stats-block',
  imports: [],
  templateUrl: './stats-block.html',
  styleUrl: './stats-block.css',
})
export class StatsBlock {
  readonly stats = input.required<GuildStats>();
}

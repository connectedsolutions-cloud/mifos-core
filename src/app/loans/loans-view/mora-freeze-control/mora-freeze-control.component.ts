import { Component, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LoansService } from 'app/loans/loans.service';
import { SettingsService } from 'app/settings/settings.service';
import { Dates } from 'app/core/utils/dates';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { DateFormatPipe } from 'app/pipes/date-format.pipe';

@Component({
  selector: 'mifosx-mora-freeze-control',
  templateUrl: './mora-freeze-control.component.html',
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    DateFormatPipe
  ]
})
export class MoraFreezeControlComponent implements OnInit {
  @Input() loanId: string;
  @Input() active = false;
  state: any;
  effectiveDate = '';
  reason = '';
  maxDate = '';
  historyAction = '';
  busy = false;

  constructor(
    private loansService: LoansService,
    private settings: SettingsService,
    private dates: Dates
  ) {}

  ngOnInit(): void {
    this.maxDate = this.dates.formatDate(new Date(this.settings.businessDate), 'yyyy-MM-dd');
    this.effectiveDate = this.maxDate;
    this.load();
  }

  load(): void {
    this.loansService.getMoraFreeze(this.loanId).subscribe((state) => {
      this.state = state;
    });
  }

  get lastEventDate(): string {
    const date = this.state?.history?.at(-1)?.effectiveDate;
    return Array.isArray(date)
      ? date.map((part: number, index: number) => (index ? String(part).padStart(2, '0') : String(part))).join('-')
      : date || '';
  }

  get validDate(): boolean {
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(this.effectiveDate) &&
      this.effectiveDate <= this.maxDate &&
      (!this.lastEventDate || this.effectiveDate >= this.lastEventDate)
    );
  }

  get visibleHistory(): any[] {
    return (this.state?.history || []).filter(
      (event: any) => !this.historyAction || event.action === this.historyAction
    );
  }

  submit(): void {
    if (!this.state || !this.active || this.busy || !this.validDate || this.reason.length > 500) {
      return;
    }
    this.busy = true;
    this.loansService
      .changeMoraFreeze(this.loanId, !this.state.moraFrozen, {
        effectiveDate: this.effectiveDate,
        dateFormat: 'yyyy-MM-dd',
        locale: 'en',
        reason: this.reason || null
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.reason = '';
          this.load();
        },
        error: () => {
          this.busy = false;
        }
      });
  }
}

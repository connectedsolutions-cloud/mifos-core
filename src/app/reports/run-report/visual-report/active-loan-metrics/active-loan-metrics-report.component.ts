import { TranslateModule } from '@ngx-translate/core';
import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { VisualReportResult } from '../visual-report-result';
import {
  ACTIVE_LOAN_METRICS,
  ActiveLoanMetricDocument,
  buildActiveLoanMetricDocument
} from './active-loan-metrics.model';
@Component({
  selector: 'mifosx-active-loan-metrics-report',
  standalone: true,
  imports: [
    CommonModule,
    TranslateModule
  ],
  templateUrl: './active-loan-metrics-report.component.html',
  styleUrls: ['./active-loan-metrics-report.component.scss']
})
export class ActiveLoanMetricsReportComponent implements OnChanges {
  @Input({ required: true }) result!: VisualReportResult;
  @Input() title = 'Balance Cartera de Préstamos';
  @Input() generatedBy = '';
  document: ActiveLoanMetricDocument | null = null;
  error = '';
  readonly metrics = ACTIVE_LOAN_METRICS;
  ngOnChanges(): void {
    try {
      this.document = buildActiveLoanMetricDocument(this.result);
      this.error = '';
    } catch (error) {
      this.document = null;
      this.error = error instanceof Error ? error.message : 'No se pudo preparar el reporte.';
    }
  }
  money(value: number | null): string {
    return value == null
      ? '—'
      : new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  }
}

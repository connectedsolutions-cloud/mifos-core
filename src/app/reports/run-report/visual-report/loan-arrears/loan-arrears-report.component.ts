import { Component, Input } from '@angular/core';
import { VisualReportResult } from '../visual-report-result';
import { ActiveLoanMetricsReportComponent } from '../active-loan-metrics/active-loan-metrics-report.component';
@Component({
  selector: 'mifosx-loan-arrears-report',
  standalone: true,
  imports: [ActiveLoanMetricsReportComponent],
  templateUrl: './loan-arrears-report.component.html',
  styleUrls: ['./loan-arrears-report.component.scss']
})
export class LoanArrearsReportComponent {
  @Input({ required: true }) result!: VisualReportResult;
  @Input() generatedBy = '';
}

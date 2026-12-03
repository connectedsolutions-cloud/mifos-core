import { Component, Input } from '@angular/core';
import {
  MatTable,
  MatColumnDef,
  MatHeaderCellDef,
  MatHeaderCell,
  MatCellDef,
  MatCell,
  MatHeaderRowDef,
  MatHeaderRow,
  MatRowDef,
  MatRow
} from '@angular/material/table';
import { MatExpansionPanel, MatExpansionPanelHeader, MatExpansionPanelTitle } from '@angular/material/expansion';
import { AccountingService } from 'app/accounting/accounting.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import {
  JournalEntryLine,
  JournalPartida,
  downloadJournalPartidas,
  formatJournalAmount,
  formatJournalDate,
  groupJournalPartidas
} from 'app/shared/accounting/gl-partida';

@Component({
  selector: 'mifosx-loan-transaction-journal-entries',
  templateUrl: './loan-transaction-journal-entries.component.html',
  styleUrl: './loan-transaction-journal-entries.component.scss',
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow
  ]
})
export class LoanTransactionJournalEntriesComponent {
  @Input() transactionId: number | null = null;

  loading = false;
  loaded = false;
  groups: JournalPartida[] = [];
  displayedColumns = [
    'glAccountCode',
    'glAccountName',
    'debit',
    'credit'
  ];

  constructor(private accountingService: AccountingService) {}

  load(): void {
    if (this.loaded || this.loading || this.transactionId == null) {
      return;
    }
    this.loading = true;
    this.accountingService.getJournalEntry(`L${this.transactionId}`).subscribe({
      next: (data) => {
        this.groups = groupJournalPartidas(data?.pageItems);
        this.loaded = true;
        this.loading = false;
      },
      error: () => {
        this.groups = [];
        this.loaded = true;
        this.loading = false;
      }
    });
  }

  journalDate(value: unknown): string {
    return formatJournalDate(value);
  }

  journalAmount(line: JournalEntryLine): string {
    return formatJournalAmount(line);
  }

  print(): void {
    const lines = this.groups.flatMap((group) => group.lines);
    void downloadJournalPartidas(lines);
  }
}

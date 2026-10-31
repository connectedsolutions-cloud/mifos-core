import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { SavingsService } from 'app/savings/savings.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { PASSBOOK_HEADER_BLANKS } from './passbook-print.logic';

@Component({
  selector: 'mifosx-savings-passbook-print',
  templateUrl: './savings-passbook-print.component.html',
  styleUrls: ['./savings-passbook-print.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    RouterLink
  ]
})
export class SavingsPassbookPrintComponent implements OnInit {
  accountId: string;
  passbookId: string;
  plan: any;
  blanks = Array.from({ length: PASSBOOK_HEADER_BLANKS });
  message = '';
  cursorForm: UntypedFormGroup;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private formBuilder: UntypedFormBuilder,
    private savingsService: SavingsService
  ) {
    this.accountId = this.route.parent.snapshot.params['savingAccountId'];
    this.passbookId = this.route.snapshot.params['passbookId'];
    this.cursorForm = this.formBuilder.group({
      startPage: [
        1,
        [
          Validators.required,
          Validators.min(1)]
      ],
      startLine: [
        1,
        [
          Validators.required,
          Validators.min(1),
          Validators.max(20)]
      ]
    });
  }

  ngOnInit() {
    this.load();
  }

  load() {
    const start = this.cursorForm.value;
    this.savingsService
      .previewSavingsPassbook(this.accountId, this.passbookId, start.startPage, start.startLine)
      .subscribe({
        next: (plan) => {
          this.plan = plan;
          this.message = '';
        },
        error: (error) => this.showError(error)
      });
  }

  printLines() {
    document.body.classList.add('credesal-passbook-print', 'credesal-passbook-print-lines');
    const cleanup = () => {
      document.body.classList.remove('credesal-passbook-print', 'credesal-passbook-print-lines');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  confirm() {
    const body: any = {
      transactionIds: (this.plan.lines || []).map((line: { transactionId: number }) => line.transactionId),
      version: this.plan.version,
      idempotencyKey: crypto.randomUUID()
    };
    if (!this.plan.cursorInitialized) {
      body.startPage = this.cursorForm.value.startPage;
      body.startLine = this.cursorForm.value.startLine;
    }
    this.savingsService.savingsPassbookCommand(this.accountId, this.passbookId, 'commitPrint', body).subscribe({
      next: () => {
        this.router.navigate(['passbooks'], { relativeTo: this.route.parent, state: { focusPassbook: true } });
      },
      error: (error) => this.showError(error)
    });
  }

  private showError(error: any) {
    this.message = error?.error?.errors?.[0]?.defaultUserMessage || 'The passbook page could not be prepared.';
  }
}

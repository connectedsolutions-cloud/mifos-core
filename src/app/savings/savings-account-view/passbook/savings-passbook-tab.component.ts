import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, DestroyRef, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Dates } from 'app/core/utils/dates';
import { SavingsService } from 'app/savings/savings.service';
import { SettingsService } from 'app/settings/settings.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { isExactPassbookNumber } from './passbook-print.logic';

@Component({
  selector: 'mifosx-savings-passbook-tab',
  templateUrl: './savings-passbook-tab.component.html',
  styleUrls: ['./savings-passbook-tab.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    RouterLink
  ]
})
export class SavingsPassbookTabComponent implements OnInit {
  @ViewChild('heading') heading: ElementRef<HTMLHeadingElement>;

  private readonly destroyRef = inject(DestroyRef);
  historySelectionMissing = false;
  selectedEventId = '';

  accountId: string;
  accountNo = '';
  holderName = '';
  passbooks: any[] = [];
  selected: any;
  message = '';
  issueForm: UntypedFormGroup;
  actionForm: UntypedFormGroup;
  lookupForm: UntypedFormGroup;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private formBuilder: UntypedFormBuilder,
    private savingsService: SavingsService,
    private settingsService: SettingsService,
    private dateUtils: Dates
  ) {
    this.accountId = this.route.parent.snapshot.params['savingAccountId'];
    const account = this.route.parent.snapshot.data['savingsAccountData'] || {};
    this.accountNo = account.accountNo;
    this.holderName = account.clientName;
    this.issueForm = this.formBuilder.group({
      passbookNumber: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]{3}$/)]
      ],
      assignedDate: [
        new Date(),
        Validators.required
      ]
    });
    this.actionForm = this.formBuilder.group({
      passbookNumber: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]{3}$/)]
      ],
      status: [
        'REPLACED',
        Validators.required
      ],
      reason: [
        '',
        Validators.required
      ],
      pageNumber: [
        1,
        Validators.required
      ],
      lineInPage: [
        1,
        Validators.required
      ]
    });
    this.lookupForm = this.formBuilder.group({
      passbookNumber: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]{3}$/)]
      ]
    });
  }

  get hasActivePassbook(): boolean {
    return this.passbooks.some((book) => book.status === 'ACTIVE');
  }

  ngOnInit() {
    this.reload();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.passbooks.length) this.openRequestedBook();
    });
    if (history.state?.focusPassbook) {
      setTimeout(() => this.heading?.nativeElement.focus());
    }
  }

  reload() {
    this.savingsService.listSavingsPassbooks(this.accountId).subscribe((books) => {
      this.passbooks = books || [];
      this.openRequestedBook();
    });
  }

  private openRequestedBook(): void {
    const requested = this.route.snapshot.queryParamMap.get('passbookId');
    this.selectedEventId = this.route.snapshot.queryParamMap.get('eventId') || '';
    const book = requested
      ? this.passbooks.find((item) => String(item.id) === requested)
      : this.passbooks.find((item) => item.status === 'ACTIVE');
    this.historySelectionMissing = !!requested && !book;
    if (book) this.open(book.id);
    else this.selected = null;
  }

  open(passbookId: number) {
    this.savingsService.getSavingsPassbook(this.accountId, passbookId).subscribe((book) => {
      this.selected = book;
      this.historySelectionMissing =
        !!this.selectedEventId && !(book.events || []).some((event: any) => String(event.id) === this.selectedEventId);
      this.message = '';
    });
  }

  issue() {
    if (!isExactPassbookNumber(this.issueForm.value.passbookNumber)) {
      return;
    }
    const assignedDate = this.dateUtils.formatDate(this.issueForm.value.assignedDate, this.settingsService.dateFormat);
    this.savingsService
      .issueSavingsPassbook(this.accountId, {
        passbookNumber: this.issueForm.value.passbookNumber,
        assignedDate,
        dateFormat: this.settingsService.dateFormat,
        locale: this.settingsService.language.code,
        idempotencyKey: crypto.randomUUID()
      })
      .subscribe({
        next: () => this.reload(),
        error: (error) => this.showError(error)
      });
  }

  lookup() {
    this.savingsService.findSavingsPassbook(this.lookupForm.value.passbookNumber).subscribe({
      next: (book) => {
        if (`${book.savingsAccountId}` !== `${this.accountId}`) {
          this.message = 'That booklet belongs to another account.';
          return;
        }
        this.open(book.id);
      },
      error: (error) => this.showError(error)
    });
  }

  replace() {
    this.command('replace', {
      passbookNumber: this.actionForm.value.passbookNumber,
      status: this.actionForm.value.status,
      reason: this.actionForm.value.reason
    });
  }

  markFull() {
    this.command('markFull', { reason: this.actionForm.value.reason });
  }

  deactivate() {
    this.command('deactivate', { status: this.actionForm.value.status, reason: this.actionForm.value.reason });
  }

  correctCursor() {
    this.command('correctCursor', {
      pageNumber: this.actionForm.value.pageNumber,
      lineInPage: this.actionForm.value.lineInPage,
      reason: this.actionForm.value.reason
    });
  }

  printIdentification() {
    document.body.classList.add('credesal-passbook-print', 'credesal-passbook-print-identification');
    const cleanup = () => {
      document.body.classList.remove('credesal-passbook-print', 'credesal-passbook-print-identification');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  private command(command: string, body: any) {
    this.savingsService
      .savingsPassbookCommand(this.accountId, this.selected.id, command, {
        ...body,
        version: this.selected.version,
        idempotencyKey: crypto.randomUUID()
      })
      .subscribe({
        next: (result) => {
          this.reload();
          if (result?.resourceId) {
            this.open(result.resourceId);
          }
          setTimeout(() => this.heading?.nativeElement.focus());
        },
        error: (error) => this.showError(error)
      });
  }

  private showError(error: any) {
    this.message =
      error?.error?.errors?.[0]?.defaultUserMessage ||
      error?.error?.defaultUserMessage ||
      'The passbook command was rejected.';
  }
}

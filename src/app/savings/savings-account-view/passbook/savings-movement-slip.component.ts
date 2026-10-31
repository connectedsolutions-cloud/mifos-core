import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { SavingsService } from 'app/savings/savings.service';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { SLIP_NATIVE_WIDTH, SLIP_SCALE, SlipField, slipCanvasHeight, visibleSlipFields } from './movement-slip.logic';

@Component({
  selector: 'mifosx-savings-movement-slip',
  templateUrl: './savings-movement-slip.component.html',
  styleUrls: ['./savings-movement-slip.component.scss'],
  imports: [...STANDALONE_SHARED_IMPORTS]
})
export class SavingsMovementSlipComponent implements OnInit {
  mode: 'receipt' | 'certification' = 'receipt';
  slip: any;
  fields: SlipField[] = [];
  scale = SLIP_SCALE;
  nativeWidth = SLIP_NATIVE_WIDTH;
  canvasHeight = slipCanvasHeight('receipt');

  constructor(
    private route: ActivatedRoute,
    private savingsService: SavingsService
  ) {}

  ngOnInit() {
    const accountId = this.route.parent.snapshot.params['savingAccountId'];
    const transactionId = this.route.parent.snapshot.params['id'];
    this.route.queryParamMap.subscribe((params) => {
      this.mode = params.get('slip') === 'certification' ? 'certification' : 'receipt';
      this.canvasHeight = slipCanvasHeight(this.mode);
      if (this.slip) {
        this.fields = this.buildFields();
      }
    });
    this.savingsService.getSavingsMovementSlip(accountId, transactionId).subscribe((slip) => {
      this.slip = {
        ...slip,
        withdrawnByLine: [
          slip.withdrawnByName,
          slip.withdrawnByIdentification
        ]
          .filter(Boolean)
          .join(' ')
      };
      this.fields = this.buildFields();
    });
  }

  text(field: SlipField): string {
    if (field.label) {
      return field.label;
    }
    const value = this.slip?.[field.value];
    if ([
        'amount',
        'previousBalance',
        'finalBalance',
        'cashAmount',
        'chequeAmount'
      ].includes(field.value)) {
      return Number(value || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
    }
    return value ?? '';
  }

  print() {
    document.body.classList.add('credesal-passbook-print', 'credesal-passbook-print-slip');
    const cleanup = () => {
      document.body.classList.remove('credesal-passbook-print', 'credesal-passbook-print-slip');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  private buildFields(): SlipField[] {
    return visibleSlipFields(this.mode, {
      note: this.slip.note,
      personRoleLabel: this.slip.personRoleLabel,
      showExtraPerson: this.slip.showExtraPerson,
      showCertificationPerson: this.slip.showCertificationPerson
    });
  }
}

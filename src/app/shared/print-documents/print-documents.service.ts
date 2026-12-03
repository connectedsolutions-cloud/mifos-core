import { Injectable } from '@angular/core';
import { canPrintFixedDepositCertificate, isShareAccountEnabled } from './certificate-print-eligibility';
import { HttpClient } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { PrintFieldsDialogComponent, PrintField } from './print-fields-dialog.component';
import {
  ageOn,
  amountWords,
  dateWords,
  numberWords,
  PrintTemplate,
  PrintTemplateId,
  PrintValues,
  shortDate,
  templateFields,
  validateBeneficiaries
} from './print-document.logic';
import { buildTemplatePdf } from './print-template-pdf';

@Injectable({ providedIn: 'root' })
export class PrintDocumentsService {
  private busy = false;
  constructor(
    private http: HttpClient,
    private dialog: MatDialog,
    private snack: MatSnackBar,
    private translate: TranslateService
  ) {}

  async download(kind: PrintTemplateId, entityId: string | number): Promise<boolean> {
    if (this.busy) {
      return false;
    }
    this.busy = true;
    try {
      if (kind === 'gl-partida') {
        throw new Error('Use downloadPrintTemplate');
      }
      const response = await fetch(new URL(`assets/print-templates/${kind}.template.json`, document.baseURI));
      if (!response.ok) {
        throw new Error('Template unavailable');
      }
      const template: PrintTemplate = await response.json();
      const account: any = await firstValueFrom(
        this.http.get(
          kind === 'preferred-share-certificate'
            ? `/sharecertificates/${entityId}`
            : kind === 'savings-contract'
              ? `/savingsaccounts/${entityId}?associations=all`
              : `/fixeddepositaccounts/${entityId}?associations=all`
        )
      );
      if (!account.clientId || (kind !== 'preferred-share-certificate' && account.currency?.code !== 'USD')) {
        throw new Error('Individual USD account required');
      }
      if (
        kind === 'preferred-share-certificate' &&
        (account.shareClassCode !== '1AP' || account.status !== 'PAGADO' || !account.certificateNumber)
      ) {
        throw new Error('Paid preferred certificate required');
      }
      if (kind === 'fixed-deposit-certificate' && !canPrintFixedDepositCertificate(account)) {
        throw new Error('Activated fixed deposit required');
      }
      if (kind === 'preferred-share-certificate') {
        if (!account.shareAccountId) {
          throw new Error('Linked share account required');
        }
        const shareAccount: any = await firstValueFrom(this.http.get(`/accounts/share/${account.shareAccountId}`));
        if (!isShareAccountEnabled(shareAccount) || shareAccount.currency?.code !== 'USD') {
          throw new Error('USD share account required');
        }
      }
      const client: any = await firstValueFrom(this.http.get(`/clients/${account.clientId}`));
      const officeId = account.officeId ?? client.officeId;
      const office: any = officeId ? await firstValueFrom(this.http.get(`/offices/${officeId}`)) : {};
      const referenceDate =
        kind === 'preferred-share-certificate'
          ? account.certificateDate
          : (account.timeline?.activatedOnDate ?? account.timeline?.submittedOnDate);
      const money = (value: unknown) =>
        value == null
          ? ''
          : Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const holder = client.displayName ?? account.clientName ?? '';
      let values: PrintValues = {};
      if (kind === 'fixed-deposit-certificate' && !(Number(account.depositAmount) > 0)) {
        throw new Error('Missing deposit principal');
      }
      if (
        kind === 'preferred-share-certificate' &&
        (!(Number(account.representedShares) > 0) ||
          !(Number(account.unitPrice) > 0) ||
          account.shareSerialStart == null ||
          account.shareSerialEnd == null)
      ) {
        throw new Error('Missing issued share values');
      }
      if (kind === 'savings-contract') {
        const age = ageOn(client.dateOfBirth, referenceDate);
        values = {
          opening_amount: '',
          account_number: account.accountNo,
          holders_description_name: holder,
          holder_age_words: age ? numberWords(Number(age)) : '',
          holder_occupation: '',
          holder_domicile: '',
          annual_rate: money(account.nominalAnnualInterestRate),
          interest_destination: 'MISMA CUENTA',
          minimum_opening_words:
            account.minRequiredOpeningBalance == null ? '' : amountWords(Number(account.minRequiredOpeningBalance)),
          signing_place_date: '',
          authorizer_name: '',
          authorizer_code: '',
          branch_name: office.name ?? '',
          branch_department: ''
        };
      } else if (kind === 'preferred-share-certificate') {
        values = {
          certificate_number: account.certificateNumber,
          minimum_capital: '34,000.00',
          minimum_capital_words: 'TREINTA Y CUATRO MIL DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA',
          holder_name: holder,
          share_count: String(account.representedShares),
          share_count_words: numberWords(Number(account.representedShares)),
          unit_price_words: amountWords(Number(account.unitPrice)),
          serial_start: String(account.shareSerialStart),
          serial_end: String(account.shareSerialEnd),
          issue_city: '',
          issue_department: '',
          issue_date_words: dateWords(account.certificateDate),
          president_name: '',
          holder_dui: '',
          holder_nit: '',
          holder_dui_issue_date: '',
          holder_address: '',
          holder_phone: client.mobileNo ?? ''
        };
      } else {
        const rows: any[] = await firstValueFrom(this.http.get<any[]>(`/depositaccounts/${entityId}/beneficiaries`));
        values = {
          certificate_number: account.accountNo,
          principal: money(account.depositAmount),
          account_number: account.accountNo,
          holder_name: holder,
          principal_words: amountWords(Number(account.depositAmount)),
          term_description:
            account.depositPeriod != null && account.depositPeriodFrequency?.id != null
              ? `${account.depositPeriod} ${{ 0: 'días', 1: 'semanas', 2: 'meses', 3: 'años' }[account.depositPeriodFrequency.id as 0 | 1 | 2 | 3] ?? account.depositPeriodFrequency.value}`
              : '',
          annual_rate: money(account.nominalAnnualInterestRate),
          payment_schedule: '',
          payment_frequency: '',
          payment_channel: '',
          opening_date_words: dateWords(referenceDate),
          interest_account_number:
            account.transferToSavingsAccount?.accountNo ??
            (account.transferInterestToSavings ? account.linkedAccount?.accountNo : '') ??
            '',
          interest_account_holder: '',
          maturity_date: shortDate(account.maturityDate),
          issue_city: '',
          issue_date_words: dateWords(referenceDate),
          beneficiaries: rows.map((row) => ({
            name: `${row.givenName} ${row.surname ?? ''}`.trim(),
            age: ageOn(row.dateOfBirth, referenceDate),
            relationship: row.relationship ?? '',
            percentage: String(row.allocationPercentage),
            address: row.address ?? ''
          }))
        };
      }
      if (kind === 'preferred-share-certificate') {
        values['beneficiaries'] = (account.beneficiaries ?? []).map((row: any) => ({
          name: `${row.firstNames} ${row.lastNames ?? ''}`.trim(),
          dui: '',
          relationship: row.relationship ?? '',
          percentage: String(row.percentage),
          address: row.address ?? ''
        }));
      }
      // Supplementary identity data has its own API permissions; a failed read must not silently become a blank print.
      if (kind === 'preferred-share-certificate') {
        const identifiers: any = await firstValueFrom(this.http.get(`/clients/${account.clientId}/identifiers`));
        for (const identifier of identifiers ?? []) {
          const type = String(identifier.documentType?.name ?? '').toUpperCase();
          if (type === 'DUI') {
            values['holder_dui'] = identifier.documentKey ?? '';
          }
          if (type === 'NIT') {
            values['holder_nit'] = identifier.documentKey ?? '';
          }
        }
      }
      if (kind === 'preferred-share-certificate') {
        const addresses: any[] = await firstValueFrom(this.http.get<any[]>(`/client/${account.clientId}/addresses`));
        const active = (addresses ?? []).filter((address: any) => address.isActive !== false);
        if (active.length === 1) {
          const address = active[0];
          const full = [
            address.addressLine1,
            address.addressLine2,
            address.addressLine3,
            address.townVillage,
            address.city
          ]
            .filter(Boolean)
            .join(', ');
          if (kind === 'preferred-share-certificate') {
            values['holder_address'] = full;
          }
        }
      }
      const optional = new Set(['holder_nit']);
      const editable = new Set([
        'opening_amount',
        'holder_age_words',
        'holder_occupation',
        'holder_domicile',
        'interest_destination',
        'signing_place_date',
        'authorizer_name',
        'authorizer_code',
        'branch_department',
        'issue_city',
        'issue_department',
        'president_name',
        'holder_dui_issue_date',
        'holder_address',
        'payment_schedule',
        'payment_frequency',
        'payment_channel',
        'interest_account_holder'
      ]);
      const fields: PrintField[] = templateFields(template).map((key) => ({
        key,
        label: this.translate.instant(`printDocuments.fields.${key}`),
        value: String(values[key] ?? ''),
        optional: optional.has(key),
        readOnly: !editable.has(key) && !!values[key]
      }));
      const beneficiaryRows = (values['beneficiaries'] ?? []) as Record<string, string>[];
      for (let index = 0; index < beneficiaryRows.length; index++) {
        for (const [
          column,
          value
        ] of Object.entries(beneficiaryRows[index])) {
          fields.push({
            key: `beneficiary_${index}_${column}`,
            label: `${this.translate.instant('printDocuments.beneficiary')} ${index + 1}: ${this.translate.instant(`printDocuments.beneficiaryFields.${column}`)}`,
            value,
            optional: column === 'dui',
            readOnly: !!value
          });
        }
      }
      const title = this.translate.instant(`printDocuments.${kind}`);
      const completed: Record<string, string> | undefined = await firstValueFrom(
        this.dialog
          .open(PrintFieldsDialogComponent, {
            width: '800px',
            maxWidth: '95vw',
            data: { title, fields, savings: kind === 'savings-contract' }
          })
          .afterClosed()
      );
      if (!completed) {
        return false;
      }
      for (const key of templateFields(template)) {
        values[key] = completed[key].trim();
      }
      for (let index = 0; index < beneficiaryRows.length; index++) {
        for (const column of Object.keys(beneficiaryRows[index])) {
          beneficiaryRows[index][column] = completed[`beneficiary_${index}_${column}`].trim();
        }
      }
      validateBeneficiaries(beneficiaryRows);
      if (kind === 'savings-contract' && !/^\d+(,\d{3})*(\.\d{1,2})?$/.test(String(values['opening_amount']))) {
        throw new Error('Invalid opening amount');
      }
      buildTemplatePdf(template, values).save(`${kind}-${String(entityId).replace(/[^a-zA-Z0-9-]/g, '')}.pdf`);
      return true;
    } catch {
      this.snack.open(this.translate.instant('printDocuments.failed'), undefined, { duration: 8000 });
      return false;
    } finally {
      this.busy = false;
    }
  }
}

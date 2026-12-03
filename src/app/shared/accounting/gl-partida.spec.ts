import { readFileSync } from 'fs';
import { join } from 'path';
import { buildTemplatePdf } from '../print-documents/print-template-pdf';
import { PrintTemplate } from '../print-documents/print-document.logic';
import { groupJournalPartidas, journalPartidaValues } from './gl-partida';

const template: PrintTemplate = JSON.parse(
  readFileSync(join(__dirname, '../../../assets/print-templates/gl-partida.template.json'), 'utf8')
);

describe('gl partida', () => {
  const lines = [
    {
      glAccountCode: '1101',
      glAccountName: 'Caja',
      entryType: { value: 'DEBIT' },
      amount: 500,
      referenceNumber: '2026-11-0001',
      transactionId: 'L22451',
      officeName: 'Central',
      transactionDate: [
        2026,
        11,
        30
      ],
      currency: { displaySymbol: '$' }
    },
    {
      glAccountCode: '1210',
      glAccountName: 'Cartera',
      entryType: { value: 'CREDIT' },
      amount: 500,
      referenceNumber: '2026-11-0001',
      transactionId: 'L22451',
      officeName: 'Central',
      transactionDate: [
        2026,
        11,
        30
      ],
      currency: { displaySymbol: '$' }
    },
    {
      glAccountCode: '1101',
      glAccountName: 'Caja',
      entryType: { value: 'CREDIT' },
      amount: 20,
      referenceNumber: '2026-11-0002',
      transactionId: 'L22451',
      officeName: 'Central',
      transactionDate: [
        2026,
        11,
        30
      ],
      currency: { displaySymbol: '$' }
    }
  ];

  it('groups lines by journal number and puts the amount on one side', () => {
    const groups = groupJournalPartidas(lines);
    expect(groups.map((group) => group.referenceNumber)).toEqual([
      '2026-11-0001',
      '2026-11-0002'
    ]);
    const values = journalPartidaValues(groups[0]);
    expect(values['journal_number']).toBe('2026-11-0001');
    expect(values['transaction_date']).toBe('30/11/2026');
    expect(values['lines']).toEqual([
      { account_code: '1101', account_name: 'Caja', debit: '$ 500.00', credit: '' },
      { account_code: '1210', account_name: 'Cartera', debit: '', credit: '$ 500.00' }
    ]);
  });

  it('fills the partida template line table', () => {
    const pdf = buildTemplatePdf(template, journalPartidaValues(groupJournalPartidas(lines)[0]));
    const body = pdf.output();
    expect(pdf.getNumberOfPages()).toBe(1);
    expect(body).toContain('1101');
    expect(body).toContain('1210');
    expect(body).toContain('2026-11-0001');
  });
});

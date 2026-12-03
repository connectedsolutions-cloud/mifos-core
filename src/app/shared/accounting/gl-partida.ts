import { downloadPrintTemplate } from '../print-documents/download-print-template';
import { PrintValues } from '../print-documents/print-document.logic';

export interface JournalEntryLine {
  glAccountCode?: string;
  glAccountName?: string;
  entryType?: { value?: string };
  amount?: number;
  referenceNumber?: string;
  transactionId?: string;
  officeName?: string;
  transactionDate?: unknown;
  currency?: { code?: string; displaySymbol?: string };
}

export interface JournalPartida {
  referenceNumber: string;
  transactionId: string;
  officeName: string;
  transactionDate: unknown;
  lines: JournalEntryLine[];
}

export function groupJournalPartidas(entries: JournalEntryLine[] | null | undefined): JournalPartida[] {
  const groups = new Map<string, JournalPartida>();
  for (const entry of entries ?? []) {
    const referenceNumber = entry.referenceNumber ?? '';
    const transactionId = entry.transactionId ?? '';
    const key = `${transactionId}|${referenceNumber}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        referenceNumber,
        transactionId,
        officeName: entry.officeName ?? '',
        transactionDate: entry.transactionDate,
        lines: []
      };
      groups.set(key, group);
    }
    group.lines.push(entry);
  }
  return [...groups.values()];
}

export function formatJournalDate(value: unknown): string {
  if (Array.isArray(value) && value.length >= 3) {
    const [
      year,
      month,
      day
    ] = value;
    return `${day}/${month}/${year}`;
  }
  if (value == null) {
    return '';
  }
  return String(value);
}

export function formatJournalAmount(entry: JournalEntryLine): string {
  if (entry.amount == null) {
    return '';
  }
  const symbol = entry.currency?.displaySymbol || entry.currency?.code || '';
  const amount = Number(entry.amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return symbol ? `${symbol} ${amount}` : amount;
}

export function journalPartidaValues(group: JournalPartida): PrintValues {
  return {
    journal_number: group.referenceNumber,
    gl_transaction_id: group.transactionId,
    transaction_date: formatJournalDate(group.transactionDate),
    office_name: group.officeName,
    lines: group.lines.map((line) => ({
      account_code: line.glAccountCode ?? '',
      account_name: line.glAccountName ?? '',
      debit: line.entryType?.value === 'DEBIT' ? formatJournalAmount(line) : '',
      credit: line.entryType?.value === 'CREDIT' ? formatJournalAmount(line) : ''
    }))
  };
}

export function journalPartidaFilename(group: JournalPartida): string {
  return `gl-partida-${group.referenceNumber || group.transactionId}`;
}

export async function downloadJournalPartidas(entries: JournalEntryLine[]): Promise<void> {
  for (const group of groupJournalPartidas(entries)) {
    await downloadPrintTemplate('gl-partida', journalPartidaValues(group), journalPartidaFilename(group));
  }
}

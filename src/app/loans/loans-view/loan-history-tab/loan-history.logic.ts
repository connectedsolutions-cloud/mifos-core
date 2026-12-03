export type LoanHistorySignal =
  | 'paid'
  | 'pending'
  | 'voided'
  | 'alert'
  | 'category'
  | 'pause'
  | 'frozen'
  | 'mora'
  | 'blocked'
  | 'clear'
  | 'restricted'
  | 'approved'
  | 'closed'
  | 'credit'
  | 'rescheduled';

export type LoanHistoryCard = 'neutral' | 'paid' | 'pending' | 'alert' | 'freeze' | 'rescheduled' | 'closed';

export interface LoanHistoryEvent {
  id: string;
  date: number[];
  iso: string;
  labelKey?: string;
  labelParams?: Record<string, string>;
  catalogLabel?: string;
  amount: number | null;
  outstanding: number | null;
  reversed: boolean;
  alert: boolean;
  portions: { principal: number; interest: number; fee: number; penalty: number } | null;
  link: string[] | null;
  detail: string | null;
  repayment: boolean;
  signal: LoanHistorySignal | null;
}

export interface LoanHistoryMonth {
  key: string;
  label: string;
  events: LoanHistoryEvent[];
}

export interface LoanHistoryRail {
  nextDue: number[] | null;
  nextAmount: number | null;
  balloonAmount: number | null;
}

export interface LoanHistorySource {
  loan: any;
  delinquencyTags?: any[] | null;
  delinquencyActions?: any[] | null;
  accountStatusHistory?: any[] | null;
  freezeHistory?: any[] | null;
  balloons?: { operations?: any[] } | null;
  reschedules?: any[] | null;
}

const DEFAULT_TRANSACTION_TYPES = new Set([
  1,
  2,
  4,
  5,
  6,
  7,
  8,
  9,
  16,
  17,
  18,
  20,
  21,
  22,
  23,
  24,
  25,
  26,
  27,
  28,
  29,
  30,
  31,
  33,
  38
]);

const NONZERO_TRANSACTION_TYPES = new Set([
  44,
  46
]);

const REPAYMENT_TRANSACTION_TYPES = new Set([
  2,
  5,
  8,
  28
]);

const ALERT_TRANSACTION_TYPES = new Set([
  6,
  25,
  27,
  38
]);

const TERM_LABELS: Record<string, string> = {
  emiAmount: 'labels.inputs.Loan history emi change',
  interestRate: 'labels.inputs.Loan history interest rate change',
  principalAmount: 'labels.inputs.Loan history principal change',
  dueDate: 'labels.inputs.Loan history due date change',
  insertInstallment: 'labels.inputs.Loan history installment added',
  deleteInstallment: 'labels.inputs.Loan history installment removed',
  graceOnInterest: 'labels.inputs.Loan history grace on interest',
  graceOnPrincipal: 'labels.inputs.Loan history grace on principal',
  extendRepaymentPeriod: 'labels.inputs.Loan history term extended',
  interestRateForInstallment: 'labels.inputs.Loan history interest rate change'
};

export function toDateParts(value: unknown): number[] | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return [
      value.getFullYear(),
      value.getMonth() + 1,
      value.getDate()
    ];
  }
  if (Array.isArray(value) && value.length >= 3) {
    const year = Number(value[0]);
    const month = Number(value[1]);
    const day = Number(value[2]);
    if (!year || !month || !day) {
      return null;
    }
    return [
      year,
      month,
      day
    ];
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [
      year,
      month,
      day
    ] = value.slice(0, 10).split('-').map(Number);
    if (!year || !month || !day) {
      return null;
    }
    return [
      year,
      month,
      day
    ];
  }
  return null;
}

export function buildLoanHistory(source: LoanHistorySource): LoanHistoryEvent[] {
  const events: LoanHistoryEvent[] = [];
  const loan = source.loan || {};
  const balloonRepayments = balloonRepaymentIds(source.balloons?.operations);

  for (const transaction of loan.transactions || []) {
    events.push(...transactionEvents(transaction, balloonRepayments));
  }

  events.push(...lifecycleEvents(loan));
  events.push(...scheduleEvents(loan));
  events.push(...termEvents(loan.loanTermVariations));
  events.push(...delinquencyTagEvents(source.delinquencyTags));
  events.push(...delinquencyPauseEvents(source.delinquencyActions, loan));
  events.push(...freezeEvents(source.freezeHistory));
  events.push(...accountStatusEvents(source.accountStatusHistory));
  events.push(...rescheduleEvents(source.reschedules));
  events.push(...balloonEvents(source.balloons?.operations));

  events.sort((left, right) => left.iso.localeCompare(right.iso) || left.id.localeCompare(right.id));
  return events;
}

export function groupLoanHistory(events: LoanHistoryEvent[], locale: string): LoanHistoryMonth[] {
  const groups = new Map<string, LoanHistoryEvent[]>();
  for (const event of events) {
    const key = event.iso.slice(0, 7);
    const group = groups.get(key);
    if (group) {
      group.push(event);
    } else {
      groups.set(key, [event]);
    }
  }
  return [...groups.entries()].map(
    ([
      key,
      monthEvents
    ]) => ({
      key,
      label: monthLabel(monthEvents[0].date, locale),
      events: monthEvents
    })
  );
}

export interface LoanHistoryEventRow {
  kind: 'event';
  event: LoanHistoryEvent;
  showDate: boolean;
  dayLabel: string;
  card: LoanHistoryCard;
  dot: LoanHistoryCard;
  pillKey: string | null;
  pillText: string | null;
  pillTone: string | null;
}

export interface LoanHistoryTodayBlock {
  kind: 'today';
  open: boolean;
}

export type LoanHistoryMonthBlock = {
  kind: 'month';
  key: string;
  label: string;
  rows: Array<LoanHistoryEventRow | LoanHistoryTodayBlock>;
};

export type LoanHistoryBlock = LoanHistoryMonthBlock | LoanHistoryTodayBlock;

export function presentLoanHistory(events: LoanHistoryEvent[], locale: string, today = new Date()): LoanHistoryBlock[] {
  const todayKey = iso([
    today.getFullYear(),
    today.getMonth() + 1,
    today.getDate()
  ]);
  const blocks: LoanHistoryBlock[] = [];
  let month: LoanHistoryMonthBlock | null = null;
  let placed = false;
  let seenDate = '';

  const flush = () => {
    if (month && month.rows.length) {
      blocks.push(month);
    }
    month = null;
    seenDate = '';
  };

  for (const event of events) {
    if (!placed && event.iso > todayKey) {
      const sameMonth = month?.key === event.iso.slice(0, 7);
      if (sameMonth && month) {
        month.rows.push({ kind: 'today', open: true });
      } else {
        flush();
        blocks.push({ kind: 'today', open: true });
      }
      placed = true;
      seenDate = '';
    }
    const key = event.iso.slice(0, 7);
    if (!month || month.key !== key) {
      flush();
      month = { kind: 'month', key, label: monthLabel(event.date, locale), rows: [] };
    }
    const showDate = event.iso !== seenDate;
    seenDate = event.iso;
    month.rows.push(eventRow(event, showDate, locale));
  }
  flush();
  if (!placed && events.length) {
    blocks.push({ kind: 'today', open: false });
  }
  markDayDots(blocks);
  return blocks;
}

export function loanHistoryRail(loan: any, balloons: { operations?: any[] } | null | undefined): LoanHistoryRail {
  const periods = loan?.repaymentSchedule?.periods || [];
  const next = periods
    .filter((period: any) => period?.period != null && toDateParts(period.dueDate))
    .filter((period: any) => Number(period.totalOutstandingForPeriod) > 0)
    .sort((left: any, right: any) =>
      iso(toDateParts(left.dueDate)!).localeCompare(iso(toDateParts(right.dueDate)!))
    )[0];

  const outstanding = (balloons?.operations || [])
    .filter((operation) => operation?.status === 'EXECUTED')
    .map((operation) => componentTotal(operation.outstanding))
    .filter((amount) => amount > 0);

  return {
    nextDue: next ? toDateParts(next.dueDate) : null,
    nextAmount: next ? Number(next.totalOutstandingForPeriod) : null,
    balloonAmount: outstanding.length ? outstanding.reduce((sum, amount) => sum + amount, 0) : null
  };
}

export function loanHistoryTransactions(association: any[] | null | undefined, paged: any[] | null | undefined): any[] {
  const byId = new Map<number, any>();
  for (const transaction of association || []) {
    if (transaction?.id != null) {
      byId.set(Number(transaction.id), transaction);
    }
  }
  for (const transaction of paged || []) {
    if (transaction?.id == null) {
      continue;
    }
    const id = Number(transaction.id);
    const existing = byId.get(id);
    byId.set(id, existing ? { ...existing, ...transaction } : transaction);
  }
  return [...byId.values()];
}

function transactionEvents(transaction: any, balloonRepayments: Set<number>): LoanHistoryEvent[] {
  const original = transactionEvent(transaction, balloonRepayments);
  if (!original) {
    return [];
  }
  const reversalDate = toDateParts(transaction?.reversedOnDate);
  if (!reversalDate) {
    return [original];
  }
  const typeId = Number(transaction?.type?.id);
  return [
    {
      ...original,
      reversed: false,
      alert: false,
      signal: transactionSignal(typeId, false)
    },
    make({
      id: `tx-${transaction.id}-reversal`,
      date: reversalDate,
      labelKey:
        typeId === 1
          ? 'labels.inputs.Loan history disbursement reversed'
          : typeId === 5
            ? 'labels.inputs.Loan history disbursement charge reversed'
            : 'labels.inputs.Loan history transaction reversed',
      amount: original.amount,
      reversed: true,
      alert: true,
      signal: 'voided',
      link: original.link
    })

  ];
}

function transactionEvent(transaction: any, balloonRepayments: Set<number>): LoanHistoryEvent | null {
  const typeId = Number(transaction?.type?.id);
  const amount = Number(transaction?.amount);
  const included = DEFAULT_TRANSACTION_TYPES.has(typeId) || (NONZERO_TRANSACTION_TYPES.has(typeId) && amount > 0);
  const date = toDateParts(transaction?.date);
  if (!included || !date) {
    return null;
  }
  const portions = portionsOf(transaction);
  const chargeDetail = chargeNames(transaction);
  const balloonPayment = balloonRepayments.has(Number(transaction.id));
  return make({
    id: `tx-${transaction.id}`,
    date,
    labelKey: balloonPayment ? 'labels.inputs.Loan history balloon payment' : undefined,
    catalogLabel: balloonPayment ? undefined : transaction.type?.value,
    amount: Number.isFinite(amount) && amount !== 0 ? amount : null,
    reversed: Boolean(transaction.manuallyReversed),
    alert: Boolean(transaction.manuallyReversed),
    portions,
    repayment: REPAYMENT_TRANSACTION_TYPES.has(typeId),
    signal: transactionSignal(typeId, Boolean(transaction.manuallyReversed)),
    link: [
      '../transactions',
      String(transaction.id)],
    detail: chargeDetail || null
  });
}

function scheduleEvents(loan: any): LoanHistoryEvent[] {
  return (loan?.repaymentSchedule?.periods || []).flatMap((period: any) => {
    if (period?.period == null) {
      return [];
    }
    const date = toDateParts(period.dueDate);
    if (!date) {
      return [];
    }
    const principal = Number(period.principalDue || period.principalOriginalDue) || 0;
    const interest = Number(period.interestDue || period.interestOriginalDue) || 0;
    const fee = Number(period.feeChargesDue) || 0;
    const penalty = Number(period.penaltyChargesDue) || 0;
    const portions = principal || interest || fee || penalty ? { principal, interest, fee, penalty } : null;
    const amount = firstAmount(period.totalOriginalDueForPeriod, period.totalDueForPeriod, portionTotal(portions));
    const outstanding = scheduleOutstanding(period);
    return [
      make({
        id: `schedule-${period.period}`,
        date,
        labelKey: 'labels.inputs.Loan history scheduled repayment',
        labelParams: { installment: String(period.period) },
        amount,
        outstanding,
        signal: outstanding === 0 ? 'paid' : outstanding != null && outstanding > 0 ? 'pending' : null,
        portions,
        repayment: true,
        link: ['../repayment-schedule']
      })

    ];
  });
}

function lifecycleEvents(loan: any): LoanHistoryEvent[] {
  const timeline = loan?.timeline || {};
  const status = loan?.status || {};
  const events: LoanHistoryEvent[] = [];
  pushLife(events, 'submitted', timeline.submittedOnDate, 'labels.inputs.Loan history submitted');
  pushLife(events, 'approved', timeline.approvedOnDate, 'labels.inputs.Loan history approved');
  pushLife(events, 'rejected', timeline.rejectedOnDate, 'labels.inputs.Loan history rejected');
  pushLife(events, 'withdrawn', timeline.withdrawnOnDate, 'labels.inputs.Loan history withdrawn');

  const hasType = (typeId: number) =>
    (loan.transactions || []).some((transaction: any) => Number(transaction?.type?.id) === typeId);
  if (!hasType(6)) {
    pushLife(events, 'writeoff', timeline.writeOffOnDate, 'labels.inputs.Loan history written off');
  }
  if (!hasType(27)) {
    pushLife(events, 'chargeoff', timeline.chargedOffOnDate, 'labels.inputs.Loan history charged off');
  }
  if (status.closedObligationsMet) {
    pushLife(events, 'closed', timeline.closedOnDate, 'labels.inputs.Loan history closed');
  }
  if (status.closedRescheduled) {
    pushLife(events, 'closed-rescheduled', timeline.closedOnDate, 'labels.inputs.Loan history closed rescheduled');
  }
  if (status.overpaid) {
    pushLife(events, 'overpaid', timeline.closedOnDate, 'labels.inputs.Loan history overpaid');
  }
  return events;
}

function pushLife(events: LoanHistoryEvent[], id: string, value: unknown, labelKey: string): void {
  const date = toDateParts(value);
  if (!date) {
    return;
  }
  events.push(make({ id: `life-${id}`, date, labelKey }));
}

function termEvents(variations: any[] | null | undefined): LoanHistoryEvent[] {
  const events: LoanHistoryEvent[] = [];
  for (const variation of variations || []) {
    const date = toDateParts(variation?.termVariationApplicableFrom);
    if (!date) {
      continue;
    }
    const term = variation?.termType?.value;
    if (term === 'interestPause') {
      events.push(
        make({
          id: `term-start-${variation.id}`,
          date,
          labelKey: 'labels.inputs.Loan history interest pause',
          link: ['../term-variations']
        })
      );
      const end = toDateParts(variation.dateValue);
      if (end) {
        events.push(
          make({
            id: `term-end-${variation.id}`,
            date: end,
            labelKey: 'labels.inputs.Loan history interest pause ended',
            link: ['../term-variations']
          })
        );
      }
      continue;
    }
    const labelKey = TERM_LABELS[term];
    if (!labelKey) {
      continue;
    }
    const decimal = variation.decimalValue;
    events.push(
      make({
        id: `term-${variation.id}`,
        date,
        labelKey,
        link: ['../term-variations'],
        detail: decimal == null || decimal === '' ? null : String(decimal)
      })
    );
  }
  return events;
}

function delinquencyTagEvents(tags: any[] | null | undefined): LoanHistoryEvent[] {
  const events: LoanHistoryEvent[] = [];
  for (const tag of tags || []) {
    const classification = tag?.delinquencyRange?.classification;
    if (!classification) {
      continue;
    }
    const added = toDateParts(tag.addedOnDate);
    if (added) {
      events.push(
        make({
          id: `tag-enter-${tag.id}`,
          date: added,
          labelKey: 'labels.inputs.Loan history entered category',
          labelParams: { category: classification },
          alert: true,
          link: ['../delinquencytags']
        })
      );
    }
    const lifted = toDateParts(tag.liftedOnDate);
    if (lifted) {
      events.push(
        make({
          id: `tag-leave-${tag.id}`,
          date: lifted,
          labelKey: 'labels.inputs.Loan history left category',
          labelParams: { category: classification },
          link: ['../delinquencytags']
        })
      );
    }
  }
  return events;
}

function delinquencyPauseEvents(actions: any[] | null | undefined, loan: any): LoanHistoryEvent[] {
  const rows = actions || [];
  if (!rows.length) {
    return (loan?.delinquent?.delinquencyPausePeriods || []).flatMap((period: any, index: number) => {
      const events: LoanHistoryEvent[] = [];
      const start = toDateParts(period.pausePeriodStart);
      const end = toDateParts(period.pausePeriodEnd);
      if (start) {
        events.push(pauseEvent(`pause-period-start-${index}`, start, 'labels.inputs.Loan history delinquency pause'));
      }
      if (end) {
        events.push(pauseEvent(`pause-period-end-${index}`, end, 'labels.inputs.Loan history delinquency pause ended'));
      }
      return events;
    });
  }

  const pauses = rows.filter((action) => action?.action === 'PAUSE');
  const resumes = rows.filter((action) => action?.action === 'RESUME');
  const used = new Set<number>();
  const events: LoanHistoryEvent[] = [];
  for (const pause of pauses) {
    const start = toDateParts(pause.startDate);
    const end = toDateParts(pause.endDate);
    if (start) {
      events.push(pauseEvent(`pause-start-${pause.id}`, start, 'labels.inputs.Loan history delinquency pause'));
    }
    const resume = resumes.find((candidate) => {
      const date = toDateParts(candidate.startDate);
      if (!date || used.has(candidate.id) || !start) {
        return false;
      }
      const resumeIso = iso(date);
      return resumeIso >= iso(start) && (!end || resumeIso <= iso(end));
    });
    if (resume) {
      used.add(resume.id);
      const date = toDateParts(resume.startDate);
      if (date) {
        events.push(pauseEvent(`pause-end-${resume.id}`, date, 'labels.inputs.Loan history delinquency pause ended'));
      }
    } else if (end) {
      events.push(pauseEvent(`pause-end-${pause.id}`, end, 'labels.inputs.Loan history delinquency pause ended'));
    }
  }
  for (const resume of resumes) {
    if (used.has(resume.id)) {
      continue;
    }
    const date = toDateParts(resume.startDate);
    if (date) {
      events.push(pauseEvent(`pause-end-${resume.id}`, date, 'labels.inputs.Loan history delinquency pause ended'));
    }
  }
  return events;
}

function pauseEvent(id: string, date: number[], labelKey: string): LoanHistoryEvent {
  return make({ id, date, labelKey, link: ['../delinquencytags'] });
}

function freezeEvents(history: any[] | null | undefined): LoanHistoryEvent[] {
  const labels: Record<string, string> = {
    FREEZE: 'labels.inputs.Loan history freeze',
    UNFREEZE: 'labels.inputs.Loan history unfreeze',
    MORA_FREEZE: 'labels.inputs.Loan history mora freeze',
    MORA_UNFREEZE: 'labels.inputs.Loan history mora unfreeze'
  };
  return (history || []).flatMap((entry) => {
    const date = toDateParts(entry?.effectiveDate);
    const labelKey = labels[entry?.action];
    if (!date || !labelKey) {
      return [];
    }
    return [make({ id: `freeze-${entry.id}`, date, labelKey, detail: entry.reason || null })];
  });
}

function accountStatusEvents(history: any[] | null | undefined): LoanHistoryEvent[] {
  const labels: Record<string, string> = {
    'BLOCKED:SET': 'labels.inputs.Loan history blocked',
    'BLOCKED:CLEAR': 'labels.inputs.Loan history unblocked',
    'RESTRICTED:SET': 'labels.inputs.Loan history restricted',
    'RESTRICTED:CLEAR': 'labels.inputs.Loan history unrestricted'
  };
  return (history || []).flatMap((entry) => {
    const date = toDateParts(entry?.effectiveDate);
    const labelKey = labels[`${entry?.status}:${entry?.action}`];
    if (!date || !labelKey) {
      return [];
    }
    return [make({ id: `status-${entry.id}`, date, labelKey, detail: entry.reason || null })];
  });
}

function rescheduleEvents(requests: any[] | null | undefined): LoanHistoryEvent[] {
  const events: LoanHistoryEvent[] = [];
  for (const request of asList(requests)) {
    const timeline = request?.timeline || {};
    pushReschedule(
      events,
      request.id,
      'submitted',
      timeline.submittedOnDate,
      'labels.inputs.Loan history reschedule submitted'
    );
    pushReschedule(
      events,
      request.id,
      'approved',
      timeline.approvedOnDate,
      'labels.inputs.Loan history reschedule approved'
    );
    pushReschedule(
      events,
      request.id,
      'rejected',
      timeline.rejectedOnDate,
      'labels.inputs.Loan history reschedule rejected'
    );
  }
  return events;
}

function pushReschedule(events: LoanHistoryEvent[], id: number, name: string, value: unknown, labelKey: string): void {
  const date = toDateParts(value);
  if (!date) {
    return;
  }
  events.push(make({ id: `reschedule-${name}-${id}`, date, labelKey, link: ['../loan-reschedules'] }));
}

function balloonEvents(operations: any[] | null | undefined): LoanHistoryEvent[] {
  return (operations || []).flatMap((operation) => {
    if (operation?.status !== 'EXECUTED' && operation?.status !== 'REVERSED') {
      return [];
    }
    const date = toDateParts(operation.effectiveDate);
    if (!date) {
      return [];
    }
    const reversed = operation.status === 'REVERSED';
    return [
      make({
        id: `balloon-${operation.id}`,
        date,
        labelKey: reversed
          ? 'labels.inputs.Loan history balloon reversed'
          : 'labels.inputs.Loan history balloon executed',
        reversed,
        alert: reversed,
        link: ['../repayment-schedule'],
        detail: operation.name || null
      })

    ];
  });
}

export interface LoanPredecessorLink {
  loanId: number;
  accountNo: string;
  clientId: number;
}

export async function collectPredecessorChain(
  loan: any,
  loadLoan: (loanId: number) => Promise<any | null>
): Promise<LoanPredecessorLink[]> {
  const seen = new Set<number>();
  if (loan?.id != null) {
    seen.add(Number(loan.id));
  }
  const links: LoanPredecessorLink[] = [];

  async function walk(current: any, fallbackClientId: number): Promise<void> {
    for (const link of predecessorLinks(current, fallbackClientId)) {
      if (seen.has(link.loanId)) {
        continue;
      }
      seen.add(link.loanId);
      const older = await loadLoan(link.loanId);
      if (older) {
        await walk(older, link.clientId);
        links.push({
          loanId: link.loanId,
          accountNo: older.accountNo || link.accountNo,
          clientId: Number(older.clientId) || link.clientId
        });
      } else {
        links.push(link);
      }
    }
  }

  await walk(loan, Number(loan?.clientId) || 0);
  return links;
}

function predecessorLinks(loan: any, fallbackClientId: number): LoanPredecessorLink[] {
  const clientId = Number(loan?.clientId) || fallbackClientId;
  return (loan?.refinancingSettlements || []).flatMap((settlement: any) => {
    const loanId = Number(settlement?.loanId);
    if (!loanId) {
      return [];
    }
    return [
      {
        loanId,
        accountNo: settlement.accountNo || String(loanId),
        clientId: Number(settlement.predecessorClientId) || clientId
      }
    ];
  });
}

function balloonRepaymentIds(operations: any[] | null | undefined): Set<number> {
  const ids = new Set<number>();
  for (const operation of operations || []) {
    for (const repayment of operation?.repayments || []) {
      if (repayment?.transactionId != null) {
        ids.add(Number(repayment.transactionId));
      }
    }
  }
  return ids;
}

function portionsOf(transaction: any): LoanHistoryEvent['portions'] {
  const portions = {
    principal: Number(transaction?.principalPortion) || 0,
    interest: Number(transaction?.interestPortion) || 0,
    fee: Number(transaction?.feeChargesPortion) || 0,
    penalty: Number(transaction?.penaltyChargesPortion) || 0
  };
  return portions.principal || portions.interest || portions.fee || portions.penalty ? portions : null;
}

function chargeNames(transaction: any): string {
  return (transaction?.loanChargePaidByList || [])
    .map((charge: any) => charge?.name || charge?.chargeName)
    .filter(Boolean)
    .join(', ');
}

function componentTotal(amounts: any): number {
  if (!amounts) {
    return 0;
  }
  return [
    'principal',
    'interest',
    'fee',
    'penalty'
  ].reduce((sum, key) => sum + (Number(amounts[key]) || 0), 0);
}

function asList(value: any): any[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (Array.isArray(value?.pageItems)) {
    return value.pageItems;
  }
  return [];
}

function scheduleOutstanding(period: any): number | null {
  if (period?.totalOutstandingForPeriod != null && period.totalOutstandingForPeriod !== '') {
    const amount = Number(period.totalOutstandingForPeriod);
    return Number.isFinite(amount) ? amount : null;
  }
  if (period?.complete === true) {
    return 0;
  }
  return null;
}

function firstAmount(...values: unknown[]): number | null {
  for (const value of values) {
    const amount = Number(value);
    if (Number.isFinite(amount) && amount !== 0) {
      return amount;
    }
  }
  return null;
}

function portionTotal(portions: LoanHistoryEvent['portions']): number {
  if (!portions) {
    return 0;
  }
  return portions.principal + portions.interest + portions.fee + portions.penalty;
}

function make(
  event: Omit<
    LoanHistoryEvent,
    'iso' | 'amount' | 'outstanding' | 'reversed' | 'alert' | 'portions' | 'link' | 'detail' | 'repayment' | 'signal'
  > &
    Partial<LoanHistoryEvent>
): LoanHistoryEvent {
  return {
    amount: null,
    outstanding: null,
    reversed: false,
    alert: false,
    portions: null,
    link: null,
    detail: null,
    repayment: false,
    signal: null,
    ...event,
    iso: iso(event.date)
  };
}

const SIGNAL_BY_LABEL: Record<string, LoanHistorySignal> = {
  'labels.inputs.Loan history entered category': 'category',
  'labels.inputs.Loan history interest pause': 'pause',
  'labels.inputs.Loan history delinquency pause': 'pause',
  'labels.inputs.Loan history freeze': 'frozen',
  'labels.inputs.Loan history mora freeze': 'mora',
  'labels.inputs.Loan history blocked': 'blocked',
  'labels.inputs.Loan history unblocked': 'clear',
  'labels.inputs.Loan history restricted': 'restricted',
  'labels.inputs.Loan history reschedule approved': 'approved',
  'labels.inputs.Loan history reschedule rejected': 'alert',
  'labels.inputs.Loan history closed': 'closed',
  'labels.inputs.Loan history overpaid': 'credit',
  'labels.inputs.Loan history closed rescheduled': 'rescheduled',
  'labels.inputs.Loan history rejected': 'alert',
  'labels.inputs.Loan history written off': 'alert',
  'labels.inputs.Loan history charged off': 'alert',
  'labels.inputs.Loan history balloon reversed': 'alert'
};

const PILL_KEYS: Record<string, string> = {
  paid: 'labels.inputs.Loan history installment paid',
  pending: 'labels.inputs.Loan history installment remaining',
  voided: 'labels.inputs.Loan history voided pill',
  pause: 'labels.inputs.Loan history pause pill',
  frozen: 'labels.inputs.Loan history frozen pill',
  mora: 'labels.inputs.Loan history mora pill',
  blocked: 'labels.inputs.Loan history block pill',
  clear: 'labels.inputs.Loan history clear pill',
  restricted: 'labels.inputs.Loan history restriction pill',
  approved: 'labels.inputs.Loan history schedule pill',
  credit: 'labels.inputs.Loan history credit balance pill'
};

const CARD_BY_SIGNAL: Record<LoanHistorySignal, LoanHistoryCard> = {
  paid: 'paid',
  pending: 'pending',
  voided: 'alert',
  alert: 'alert',
  category: 'alert',
  blocked: 'alert',
  clear: 'paid',
  closed: 'closed',
  credit: 'paid',
  approved: 'paid',
  frozen: 'freeze',
  mora: 'freeze',
  restricted: 'freeze',
  pause: 'neutral',
  rescheduled: 'rescheduled'
};

const PILL_TONE: Record<string, string> = {
  paid: 'paid',
  clear: 'paid',
  pending: 'pending',
  voided: 'alert',
  frozen: 'freeze',
  mora: 'freeze',
  restricted: 'freeze',
  pause: 'pause',
  approved: 'solid',
  credit: 'credit',
  blocked: 'solid-alert',
  category: 'solid-alert'
};

const CARD_RANK: Record<LoanHistoryCard, number> = {
  neutral: 0,
  rescheduled: 1,
  paid: 2,
  closed: 3,
  freeze: 4,
  pending: 5,
  alert: 6
};

function transactionSignal(typeId: number, reversed: boolean): LoanHistorySignal | null {
  if (reversed) {
    return 'voided';
  }
  if (ALERT_TRANSACTION_TYPES.has(typeId)) {
    return 'alert';
  }
  if (REPAYMENT_TRANSACTION_TYPES.has(typeId)) {
    return 'paid';
  }
  return null;
}

function eventSignal(event: LoanHistoryEvent): LoanHistorySignal | null {
  if (event.reversed) {
    return 'voided';
  }
  if (event.signal) {
    return event.signal;
  }
  return event.labelKey ? SIGNAL_BY_LABEL[event.labelKey] || null : null;
}

function eventRow(event: LoanHistoryEvent, showDate: boolean, locale: string): LoanHistoryEventRow {
  const signal = eventSignal(event);
  return {
    kind: 'event',
    event,
    showDate,
    dayLabel: dayLabel(event.date, locale),
    card: signal ? CARD_BY_SIGNAL[signal] : 'neutral',
    dot: 'neutral',
    pillKey: signal && signal !== 'category' ? PILL_KEYS[signal] || null : null,
    pillText: signal === 'category' ? event.labelParams?.category || null : null,
    pillTone: signal ? PILL_TONE[signal] || null : null
  };
}

function markDayDots(blocks: LoanHistoryBlock[]): void {
  for (const block of blocks) {
    if (block.kind !== 'month') {
      continue;
    }
    let index = 0;
    while (index < block.rows.length) {
      const row = block.rows[index];
      if (row.kind !== 'event') {
        index += 1;
        continue;
      }
      const day = row.event.iso;
      let tone = row.card;
      let end = index;
      while (end < block.rows.length) {
        const candidate = block.rows[end];
        if (candidate.kind !== 'event' || candidate.event.iso !== day) {
          break;
        }
        if (CARD_RANK[candidate.card] > CARD_RANK[tone]) {
          tone = candidate.card;
        }
        end += 1;
      }
      row.dot = tone;
      index = end;
    }
  }
}

function dayLabel(parts: number[], locale: string): string {
  const formatted = new Intl.DateTimeFormat(locale || 'es-MX', { day: 'numeric', month: 'short' })
    .format(new Date(parts[0], parts[1] - 1, parts[2]))
    .replace(/\./g, '');
  return (locale || 'es-MX').toLowerCase().startsWith('es') ? formatted.toLowerCase() : formatted;
}

function iso(parts: number[]): string {
  return `${parts[0]}-${String(parts[1]).padStart(2, '0')}-${String(parts[2]).padStart(2, '0')}`;
}

function monthLabel(parts: number[], locale: string): string {
  const formatted = new Intl.DateTimeFormat(locale || 'es-MX', { month: 'long', year: 'numeric' }).format(
    new Date(parts[0], parts[1] - 1, parts[2])
  );
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

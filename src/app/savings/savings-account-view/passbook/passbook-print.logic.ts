export const PASSBOOK_LINES_PER_PAGE = 20;
export const PASSBOOK_HEADER_BLANKS = 5;
export const PASSBOOK_NUMBER = /^[0-9]{3}$/;

export function isExactPassbookNumber(value: string): boolean {
  return PASSBOOK_NUMBER.test(value || '');
}

export function streamRow(lineInPage: number): number {
  return PASSBOOK_HEADER_BLANKS + lineInPage;
}

export function advanceCursor(
  page: number,
  line: number,
  printedCount: number
): { page: number; line: number; full: boolean } {
  const cursor = line + printedCount;
  if (cursor > PASSBOOK_LINES_PER_PAGE) {
    return { page: page + 1, line: 1, full: false };
  }
  return { page, line: cursor, full: false };
}

import { ChargesTabComponent } from './charges-tab.component';

describe('130.4.5 annual charge month/day rendering', () => {
  const format = ChargesTabComponent.prototype.formatChargeMonthDay;
  it('renders the native ISO month-day string without crashing change detection', () => {
    expect(format('--12-05')).toBe('12/05');
    expect(format('12-05')).toBe('12/05');
  });
  it('preserves legacy array rendering and absent values', () => {
    expect(
      format([
        12,
        5
      ])
    ).toBe('12/5');
    expect(format(null)).toBe('');
    expect(format(undefined)).toBe('');
  });
});

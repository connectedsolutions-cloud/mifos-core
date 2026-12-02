import {
  employeeBadgeColor,
  employeeBadgeTextColor,
  employeeInitials,
  EMPLOYEE_BADGE_COLORS
} from './employee-badge.logic';

describe('employee badge', () => {
  it('builds initials from the first name and then the last name', () => {
    expect(employeeInitials('robert', 'ayala')).toBe('RA');
  });

  it('drops accents before taking the first letter', () => {
    expect(employeeInitials('Ángel', 'Ñoño')).toBe('AN');
  });

  it('uses the remaining name when one is missing', () => {
    expect(employeeInitials('', 'Ayala')).toBe('A');
    expect(employeeInitials(null, null)).toBe('?');
  });

  it('keeps the same fallback color for an employee id', () => {
    const first = employeeBadgeColor(15, null);
    const again = employeeBadgeColor('15', '  ');
    expect(first).toBe(again);
    expect(EMPLOYEE_BADGE_COLORS).toContain(first);
  });

  it('uses a saved hex color instead of the fallback', () => {
    expect(employeeBadgeColor(15, '#0f766e')).toBe('#0F766E');
    expect(employeeBadgeColor(15, 'blue')).toBe(employeeBadgeColor(15, null));
  });

  it('uses ink initials on the yellow swatches and white initials on the rest', () => {
    expect(employeeBadgeTextColor('#e2a30a')).toBe('#2A211C');
    expect(employeeBadgeTextColor('#D4C20A')).toBe('#2A211C');
    expect(employeeBadgeTextColor('#C4451A')).toBe('#FFFFFF');
    expect(employeeBadgeTextColor('#1F6BAD')).toBe('#FFFFFF');
  });
});

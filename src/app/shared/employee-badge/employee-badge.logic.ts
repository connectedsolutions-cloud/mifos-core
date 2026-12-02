export const EMPLOYEE_BADGE_COLORS = [
  '#C4451A',
  '#A16207',
  '#E2A30A',
  '#D4C20A',
  '#3D7A22',
  '#1E6B45',
  '#1F6BAD',
  '#42389F',
  '#C42A32',
  '#B02E55'
];

const INK_BADGE_COLORS = new Set([
  '#E2A30A',
  '#D4C20A'
]);

const INK = '#2A211C';

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export function employeeInitials(firstName?: string | null, lastName?: string | null): string {
  const initials = `${firstLetter(firstName)}${firstLetter(lastName)}`;
  return initials || '?';
}

export function employeeFullName(
  firstName?: string | null,
  lastName?: string | null,
  displayName?: string | null
): string {
  const parts = [
    firstName,
    lastName
  ]
    .map((value) => (value || '').trim())
    .filter((value) => value.length > 0);
  if (parts.length > 0) {
    return parts.join(' ');
  }
  return (displayName || '').trim();
}

export function employeeBadgeColor(staffId?: number | string | null, savedColor?: string | null): string {
  const saved = (savedColor || '').trim();
  if (HEX_COLOR.test(saved)) {
    return saved.toUpperCase();
  }
  const id = Number(staffId);
  const index = Number.isFinite(id) ? Math.abs(Math.trunc(id)) % EMPLOYEE_BADGE_COLORS.length : 0;
  return EMPLOYEE_BADGE_COLORS[index];
}

export function employeeBadgeTextColor(background?: string | null): string {
  const color = (background || '').trim().toUpperCase();
  return INK_BADGE_COLORS.has(color) ? INK : '#FFFFFF';
}

function firstLetter(value?: string | null): string {
  const stripped = (value || '').normalize('NFD').replace(/\p{M}/gu, '').trim();
  const match = stripped.match(/\p{L}/u);
  return match ? match[0].toUpperCase() : '';
}

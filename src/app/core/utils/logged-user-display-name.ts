/**
 * Forward-facing label for a logged-in user.
 * Matches AppUser.getDisplayName: the linked employee, then the account's own name.
 */
export function loggedUserDisplayName(
  user:
    | {
        staff?: { displayName?: string | null } | null;
        firstname?: string | null;
        lastname?: string | null;
        username?: string | null;
      }
    | null
    | undefined
): string {
  const employeeName = `${user?.staff?.displayName ?? ''}`.trim();
  if (employeeName) {
    return employeeName;
  }
  const accountName = `${user?.firstname ?? ''} ${user?.lastname ?? ''}`.trim();
  return accountName || `${user?.username ?? ''}`.trim();
}

/** Label for the signed-in session. Credentials carry the employee name and the login username. */
export function sessionUserLabel(
  credentials:
    | {
        staffDisplayName?: string | null;
        username?: string | null;
      }
    | null
    | undefined
): string {
  const employeeName = `${credentials?.staffDisplayName ?? ''}`.trim();
  return employeeName || `${credentials?.username ?? ''}`.trim();
}

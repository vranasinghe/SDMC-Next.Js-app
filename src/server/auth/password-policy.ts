// Password rules for the Owner account (NIST SP 800-63B: length over composition rules).
// Shared by Better Auth (sign-in and password change) and the provisioning command.

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

/** A problem with the new password, or null when it is acceptable. */
export function passwordProblem(password: string, context: { email?: string; name?: string } = {}): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  if (password.trim() !== password) return 'The password must not start or end with a space.';
  if (new Set(password).size < 5) return 'The password repeats too few different characters.';
  const lower = password.toLowerCase();
  const email = context.email?.trim().toLowerCase();
  if (email && (lower.includes(email) || lower.includes(email.split('@')[0] ?? email))) return 'The password must not contain the e-mail address.';
  if (/^(password|qwerty|letmein|welcome|admin|sdmc)/i.test(password)) return 'The password starts with a commonly guessed word.';
  return null;
}

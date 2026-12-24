const COMMON = [
  '1234567890', '0123456789', '1234567891', 'password123', 'password1234', 'passw0rd123',
  'qwertyuiop', 'qwerty12345', 'iloveyou123', 'admin12345', 'administrator', 'welcome123',
];

// Applies only when a password is set, so existing accounts can still sign in
export function passwordProblem(password: string): string | null {
  if (password.length < 10) return 'Use a password with at least 10 characters.';
  if (/^\d+$/.test(password) || /^(.)\1+$/.test(password) || COMMON.includes(password.toLowerCase())) {
    return 'That password is too easy to guess. Mix words, numbers or symbols.';
  }
  return null;
}

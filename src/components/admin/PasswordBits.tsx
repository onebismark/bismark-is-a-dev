import { passwordStrength, timesBreached } from './security';

export function StrengthMeter({ pw }: { pw: string }) {
  const s = passwordStrength(pw);
  if (!pw) return null;
  return (
    <div class="adm-strength" data-score={s.score} aria-live="polite">
      <div class="adm-strength-bar"><span style={{ width: `${(s.score + 1) * 20}%` }} /></div>
      <small><strong>{s.label}</strong>{s.tip ? ` · ${s.tip}` : ''}</small>
    </div>
  );
}

/** Rules every new password must pass. Returns an error message, or '' when fine. */
export async function newPasswordProblem(pw: string, pw2: string): Promise<string> {
  if (pw.length < 10) return 'Use at least 10 characters.';
  if (pw !== pw2) return "The two new passwords don't match.";
  if (passwordStrength(pw).score < 2) return passwordStrength(pw).tip || 'Choose a stronger password.';
  const seen = await timesBreached(pw);
  if (seen && seen > 0) return `This password has appeared in ${seen.toLocaleString()} data breaches, so attackers try it first. Choose a different one.`;
  return '';
}


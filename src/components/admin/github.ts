// "Continue with GitHub" for the dashboard, limited to one GitHub account.
// Turned on by PUBLIC_GITHUB_LOGIN (your GitHub username). The real lock is server-side:
// only users listed in the admins table can read or change anything, and your GitHub
// login is connected to your existing admin account from Account → Sign-in methods.
import type { User } from '@supabase/supabase-js';
import { db } from './db';
import { dashboardUrl } from './hosts';

export const GITHUB_LOGIN = ((import.meta.env.PUBLIC_GITHUB_LOGIN as string | undefined) || '').trim().replace(/^@/, '');
export const githubOn = !!GITHUB_LOGIN;

const NOTICE = 'lb-github-notice';

export async function signInWithGitHub(): Promise<string | null> {
  const { error } = await db()!.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: dashboardUrl(), scopes: 'read:user' } });
  return error ? error.message : null;
}

export async function connectGitHub(): Promise<string | null> {
  const { error } = await db()!.auth.linkIdentity({ provider: 'github', options: { redirectTo: dashboardUrl('/account'), scopes: 'read:user' } });
  return error ? error.message : null;
}

export const githubIdentity = (user: User | null | undefined) => user?.identities?.find((i) => i.provider === 'github');
export const githubUsername = (user: User | null | undefined) => {
  const d = githubIdentity(user)?.identity_data ?? {};
  return String(d.user_name ?? d.preferred_username ?? '');
};

/** A GitHub identity that isn't yours: say so and sign it out. Returns true when it did. */
export async function rejectOtherGitHub(user: User | null | undefined): Promise<boolean> {
  if (!githubOn || !user) return false;
  const usesGitHub = (user.app_metadata?.providers as string[] | undefined)?.includes('github') || !!githubIdentity(user);
  if (!usesGitHub) return false;
  // ask the server for the up-to-date list of connected accounts
  const fresh = (await db()!.auth.getUser()).data.user ?? user;
  const name = githubUsername(fresh);
  if (!githubOn || !name || name.toLowerCase() === GITHUB_LOGIN.toLowerCase()) return false;
  try { sessionStorage.setItem(NOTICE, `GitHub account @${name} isn't allowed here.`); } catch { /* ignore */ }
  await db()!.auth.signOut({ scope: 'local' });
  return true;
}

/** Message to show on the sign-in screen after a GitHub attempt (rejected account, or an error from GitHub/Supabase). */
export function takeGitHubNotice(): string | null {
  try {
    const m = sessionStorage.getItem(NOTICE);
    if (m) { sessionStorage.removeItem(NOTICE); return m; }
  } catch { /* ignore */ }
  const params = new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
  const err = params.get('error_description');
  if (!err) return null;
  history.replaceState(null, '', location.pathname);
  if (/signups? not allowed|user not found|identity is not linked/i.test(err))
    return 'That GitHub account isn’t connected to the dashboard. Sign in with your email, then connect GitHub under Account → Sign-in methods.';
  if (/already linked|identity_already_exists/i.test(err)) return 'That GitHub account is already connected to a different user.';
  return `GitHub sign-in didn’t work: ${err.replace(/\+/g, ' ')}`;
}

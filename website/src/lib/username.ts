/** Checking a username with the database, and what to say about it: the pop-up and the Sign up form share these. */
export const USERNAME_MSG: Record<string, string> = {
  username_invalid: '3 to 20 letters, numbers or underscores.',
  username_taken: 'That username is taken. Try another.',
  username_reserved: 'That username is reserved. Try another.',
};

/**
 * What's wrong with a username, or '' if it's free. Reserved names (the team's) aren't refused here: only the
 * database knows whose email may have one, and it checks when the account is made. If it can't be asked, say
 * nothing: it's checked again at sign-up.
 */
export async function nameProblem(name: string, rpc: <T>(fn: string, args: Record<string, unknown>) => Promise<T>): Promise<string> {
  try {
    const r = await rpc<string>('check_username', { name });
    return !r || r === 'ok' || r === 'username_reserved' ? '' : USERNAME_MSG[r] ?? 'Try another username.';
  } catch {
    return '';
  }
}

import { BRANDS, Store, emailLayout, escapeHtml } from '@greenlove/shared';

export interface RenderedEmail { subject: string; html: string; text: string; tag: string }

export type AccountEmailKind = 'verify-signup' | 'reset-password' | 'verify-email-change' | 'sign-in-code' | 'temporary-password';

/**
 * Account emails (Cognito codes), branded for the store the shopper used. Accounts are shared between stores,
 * so the same person may get these from either brand depending on which site they were on.
 */
export function accountEmail(kind: AccountEmailKind, store: Store, code: string, email: string): RenderedEmail {
  const { name, email: c } = BRANDS[store];
  const codeBlock = `<p style="margin:24px 0;font-family:'Courier New',Courier,monospace;font-size:30px;font-weight:bold;letter-spacing:6px;color:${c.text}">${escapeHtml(code)}</p>`;
  const ignore = `<p style="font-size:13px;color:${c.muted}">If you didn't ask for this, you can ignore this email.</p>`;

  const content = (): { subject: string; heading: string; intro: string; after: string } => {
    switch (kind) {
      case 'verify-signup':
        return {
          subject: `Your ${name} verification code`,
          heading: `Welcome to ${name}!`,
          intro: 'Enter this code to finish creating your account:',
          after: 'The code expires in 24 hours.',
        };
      case 'reset-password':
        return {
          subject: `Reset your ${name} password`,
          heading: 'Reset your password',
          intro: 'Enter this code to choose a new password:',
          after: 'The code expires in 1 hour.',
        };
      case 'verify-email-change':
        return {
          subject: `Confirm your new ${name} email address`,
          heading: 'Confirm your email address',
          intro: 'Enter this code to confirm this is your new email address:',
          after: 'The code expires in 24 hours.',
        };
      case 'sign-in-code':
        return {
          subject: `Your ${name} sign-in code`,
          heading: 'Your sign-in code',
          intro: 'Enter this code to finish signing in:',
          after: 'The code expires in a few minutes.',
        };
      case 'temporary-password':
        return {
          subject: `Your ${name} account`,
          heading: `Your ${name} account is ready`,
          intro: `Sign in with your email address (${email}) and this temporary password. You'll be asked to choose a new one:`,
          after: 'The temporary password expires in 7 days.',
        };
    }
  };

  const m = content();
  const html = emailLayout(m.heading, `<p>${escapeHtml(m.intro)}</p>${codeBlock}<p>${escapeHtml(m.after)}</p>${ignore}`, store);
  const text = [m.heading, '', m.intro, '', code, '', m.after, "If you didn't ask for this, you can ignore this email.", '', name].join('\n');
  return { subject: m.subject, html, text, tag: `account-${kind}` };
}

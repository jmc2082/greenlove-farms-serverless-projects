import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { BRANDS, DEFAULT_STORE, Store, storeSender } from './stores';

const client = new SESv2Client({});

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  tag: string; // e.g. 'order-lookup', for SES event tracking
  store?: Store; // whose sender to use; default farms
}

/**
 * Sends a transactional email through SES. Sender and reply-to are the store's (SES_FROM / SES_REPLY_TO for
 * farms, SES_FROM_SUSTAINDIY / SES_REPLY_TO_SUSTAINDIY for Sustain DIY); the configuration set is SES_CONFIG_SET.
 * Each stack fills these from SSM /greenlove/{env}/ses/*. Returns the SES message id.
 */
export async function sendEmail(msg: EmailMessage): Promise<string | undefined> {
  const store = msg.store ?? DEFAULT_STORE;
  const { from, replyTo } = storeSender(store);
  const res = await client.send(
    new SendEmailCommand({
      FromEmailAddress: from,
      Destination: { ToAddresses: [msg.to] },
      ReplyToAddresses: replyTo ? [replyTo] : undefined,
      ConfigurationSetName: process.env.SES_CONFIG_SET || undefined,
      EmailTags: [{ Name: 'type', Value: msg.tag }, { Name: 'store', Value: store }],
      Content: {
        Simple: {
          Subject: { Data: msg.subject, Charset: 'UTF-8' },
          Body: { Html: { Data: msg.html, Charset: 'UTF-8' }, Text: { Data: msg.text, Charset: 'UTF-8' } },
        },
      },
    })
  );
  return res.MessageId;
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** The store's email frame: wordmark, heading, body HTML (already escaped) and footer. Inline styles only. */
export function emailLayout(heading: string, bodyHtml: string, store: Store = DEFAULT_STORE): string {
  const b = BRANDS[store];
  const c = b.email;
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:${c.background};font-family:${c.headingFont};color:${c.text}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.background};padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;padding:32px 28px">
<tr><td style="font-family:${c.headingFont};font-size:14px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${c.accent};padding-bottom:8px">${escapeHtml(b.name)}</td></tr>
<tr><td style="font-family:${c.headingFont};font-size:24px;line-height:1.3;padding-bottom:16px">${escapeHtml(heading)}</td></tr>
<tr><td style="font-family:${c.bodyFont};font-size:15px;line-height:1.6;color:${c.bodyText}">${bodyHtml}</td></tr>
</table>
<p style="font-family:${c.bodyFont};font-size:12px;color:${c.muted};margin:16px 0 0">${escapeHtml(b.footer)}</p>
</td></tr></table>
</body></html>`;
}

export const emailButton = (href: string, label: string, store: Store = DEFAULT_STORE) => {
  const c = BRANDS[store].email;
  return `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="background:${c.accent};color:${c.buttonText};text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold;display:inline-block">${escapeHtml(label)}</a></p>`;
};

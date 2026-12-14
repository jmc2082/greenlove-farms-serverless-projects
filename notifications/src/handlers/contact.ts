import { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { getDb, ok, badRequest, tooManyRequests, serverError, escapeHtml, emailLayout } from '@greenlove/shared';

const ses = new SESv2Client({});

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const PHONE = /^[0-9()+.\-\s]{7,20}$/;
const PER_ADDRESS_PER_HOUR = 5;

interface ContactMessage {
  fullName: string;
  email: string;
  phone: string | null;
  topic: string;
  message: string;
  ip: string | null;
  userAgent: string | null;
  emailStatus: 'SENT' | 'FAILED';
  createdAt: Date;
}

function parseJson(body: string | undefined, isBase64?: boolean): Record<string, unknown> | null {
  try {
    const raw = isBase64 && body ? Buffer.from(body, 'base64').toString('utf8') : body;
    const v = JSON.parse(raw ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

// One line of plain text: trimmed, inner whitespace (including line breaks) collapsed, capped.
const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/**
 * POST /contact/messages — body { fullName, email, phone?, topic, message, website? }
 * The website's contact form. Saves the message and emails it to the support mailbox (CONTACT_TO), with the
 * sender's address as reply-to so staff can answer straight from their inbox. `website` is a hidden
 * honeypot field: when a bot fills it in, the request is accepted and quietly dropped.
 */
export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const body = parseJson(event.body, event.isBase64Encoded);
  if (!body) return badRequest('Invalid JSON body');
  if (line(body['website'], 200)) return ok({ received: true });

  const fullName = line(body['fullName'], 100);
  const email = line(body['email'], 254).toLowerCase();
  const phone = line(body['phone'], 20);
  const topic = line(body['topic'], 120);
  const message = typeof body['message'] === 'string' ? body['message'].replace(/\r\n?/g, '\n').trim().slice(0, 5000) : '';

  const errors: Record<string, string> = {};
  if (fullName.length < 2) errors['fullName'] = 'Enter your name.';
  if (!EMAIL.test(email)) errors['email'] = 'Enter a valid email address.';
  if (phone && !PHONE.test(phone)) errors['phone'] = 'Enter a valid phone number.';
  if (topic.length < 2) errors['topic'] = 'Choose a topic.';
  if (message.length < 3) errors['message'] = 'Enter a message.';
  if (Object.keys(errors).length) return badRequest('Please check the form.', errors);

  const to = process.env.CONTACT_TO;
  const from = process.env.SES_FROM;
  if (!to || !from) {
    console.error('contact: CONTACT_TO or SES_FROM is not set');
    return serverError();
  }

  try {
    const col = (await getDb()).collection<ContactMessage>('contactMessages');
    const ip = event.requestContext?.http?.sourceIp ?? null;
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const recent = await col.countDocuments({ $or: [{ email }, ...(ip ? [{ ip }] : [])], createdAt: { $gte: since } });
    if (recent >= PER_ADDRESS_PER_HOUR) return tooManyRequests('You’ve sent several messages already. Please try again later.');

    const doc: ContactMessage = {
      fullName,
      email,
      phone: phone || null,
      topic,
      message,
      ip,
      userAgent: line(event.headers?.['user-agent'], 300) || null,
      emailStatus: 'SENT',
      createdAt: new Date(),
    };

    const rows: [string, string][] = [
      ['Name', fullName],
      ['Email', email],
      ...(phone ? [['Phone', phone] as [string, string]] : []),
      ['Topic', topic],
    ];
    const html = emailLayout(
      'New message from the website',
      `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:16px">${rows
        .map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#7a7f75">${k}</td><td style="padding:2px 0">${escapeHtml(v)}</td></tr>`)
        .join('')}</table><p style="white-space:pre-wrap;margin:0">${escapeHtml(message)}</p><p style="margin-top:20px;color:#7a7f75;font-size:13px">Reply to this email to answer ${escapeHtml(fullName)} directly.</p>`
    );
    const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${message}\n`;

    try {
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: from,
          Destination: { ToAddresses: [to] },
          ReplyToAddresses: [email],
          ConfigurationSetName: process.env.SES_CONFIG_SET || undefined,
          EmailTags: [{ Name: 'type', Value: 'contact-form' }],
          Content: {
            Simple: {
              Subject: { Data: `Website message: ${topic} — ${fullName}`.slice(0, 200), Charset: 'UTF-8' },
              Body: { Html: { Data: html, Charset: 'UTF-8' }, Text: { Data: text, Charset: 'UTF-8' } },
            },
          },
        })
      );
    } catch (err) {
      // Keep the message so staff can still find it, but tell the visitor it didn't go through.
      console.error('contact: email failed', err);
      await col.insertOne({ ...doc, emailStatus: 'FAILED' });
      return serverError('Your message couldn’t be sent. Please email us instead.');
    }

    await col.insertOne(doc);
    return ok({ received: true });
  } catch (err) {
    console.error('contact error', err);
    return serverError();
  }
};

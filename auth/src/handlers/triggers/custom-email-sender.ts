import { CustomEmailSenderTriggerHandler } from 'aws-lambda';
import { CommitmentPolicy, KmsKeyringNode, buildClient } from '@aws-crypto/client-node';
import { sendEmail, storeOf } from '@greenlove/shared';
import { AccountEmailKind, accountEmail } from '../../lib/account-emails';

// Cognito encrypts each code with our KMS key (CustomSenderKey in template.yaml); only this function can read it.
const { decrypt } = buildClient(CommitmentPolicy.REQUIRE_ENCRYPT_ALLOW_DECRYPT);
const keyring = new KmsKeyringNode({ keyIds: [process.env.KMS_KEY_ARN!] });

const KIND: Record<string, AccountEmailKind> = {
  CustomEmailSender_SignUp: 'verify-signup',
  CustomEmailSender_ResendCode: 'verify-signup',
  CustomEmailSender_ForgotPassword: 'reset-password',
  CustomEmailSender_UpdateUserAttribute: 'verify-email-change',
  CustomEmailSender_VerifyUserAttribute: 'verify-email-change',
  CustomEmailSender_Authentication: 'sign-in-code',
  CustomEmailSender_AdminCreateUser: 'temporary-password',
};

/**
 * Sends every account email for the user pool (Cognito sends none itself once this trigger is set), branded for
 * the store the shopper is on. The /auth endpoints pass that store as ClientMetadata { store }; anything without
 * it (admin tools, the console, older clients) gets the GreenLove Farms version.
 *
 * Cognito calls this asynchronously and retries on error, so a failure throws.
 */
export const handler: CustomEmailSenderTriggerHandler = async (event) => {
  const kind = KIND[event.triggerSource];
  if (!kind || event.triggerSource === 'CustomEmailSender_AccountTakeOverNotification') {
    // AccountTakeOverNotification needs threat protection, which this pool doesn't use.
    console.warn('custom email sender: unhandled trigger', { triggerSource: event.triggerSource });
    return;
  }
  const to = event.request.userAttributes['email'];
  if (!to || !event.request.code) {
    console.error('custom email sender: missing email or code', { triggerSource: event.triggerSource });
    return;
  }

  const { plaintext } = await decrypt(keyring, Buffer.from(event.request.code, 'base64'));
  const store = storeOf(event.request.clientMetadata?.['store']);
  const msg = accountEmail(kind, store, plaintext.toString('utf8'), to);
  const messageId = await sendEmail({ to, subject: msg.subject, html: msg.html, text: msg.text, tag: msg.tag, store });
  console.log('account email sent', { triggerSource: event.triggerSource, store, messageId });
};

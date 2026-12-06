import { SignatureError, ValidationError } from '../../errors.js';
import type { VerifyWebhookParams, WebhookEvent } from '../../interfaces/webhook.interface.js';
import { verifySignature } from '../../security/signature.js';
import { bodyToString } from '../../utils/body.js';
import { isRecord } from '../../utils/object.js';
import { assertNonEmptyString } from '../../utils/validation.js';
import type { ResolvedRazorpayConfig } from './razorpay.config.js';
import { toWebhookEvent } from './razorpay.mapper.js';
import type { RazorpayWebhookPayload } from './razorpay.types.js';

/** Checks X-Razorpay-Signature: HMAC-SHA256 of the raw body with the webhook secret. Returns false for a missing signature. */
export function verifyWebhookSignature(params: VerifyWebhookParams, config: ResolvedRazorpayConfig): boolean {
  const { webhookSecret } = config;
  assertNonEmptyString(webhookSecret, 'config.webhookSecret');
  return verifySignature(params.body, params.signature, webhookSecret);
}

export function parseWebhookEvent(params: VerifyWebhookParams, config: ResolvedRazorpayConfig): WebhookEvent {
  if (!verifyWebhookSignature(params, config)) {
    throw new SignatureError('Invalid Razorpay webhook signature');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyToString(params.body));
  } catch {
    throw new ValidationError('Malformed Razorpay webhook payload');
  }
  if (!isRecord(parsed) || typeof parsed['event'] !== 'string') {
    throw new ValidationError('Malformed Razorpay webhook payload');
  }
  return toWebhookEvent(parsed as unknown as RazorpayWebhookPayload);
}

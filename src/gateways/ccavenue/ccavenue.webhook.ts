import { SignatureError } from '../../errors.js';
import type { VerifyWebhookParams, WebhookEvent } from '../../interfaces/webhook.interface.js';
import { bodyToString } from '../../utils/body.js';
import type { ResolvedCCAvenueConfig } from './ccavenue.config.js';
import { decryptCallback } from './ccavenue.crypto.js';
import { toWebhookEvent } from './ccavenue.mapper.js';

/**
 * CCAvenue notifications are not signed; they carry AES-encrypted `encResponse` data. `body` is the raw
 * form body or the bare `encResponse`, and `signature` is unused. Valid means it decrypts with the working key.
 * There is no MAC or nonce, so confirm with `fetchOrder` before fulfilling to rule out replays.
 */
export function verifyWebhookSignature(params: VerifyWebhookParams, config: ResolvedCCAvenueConfig): boolean {
  try {
    decryptCallback(bodyToString(params.body), config.workingKey);
    return true;
  } catch {
    return false;
  }
}

export function parseWebhookEvent(params: VerifyWebhookParams, config: ResolvedCCAvenueConfig): WebhookEvent {
  try {
    return toWebhookEvent(decryptCallback(bodyToString(params.body), config.workingKey));
  } catch {
    throw new SignatureError('Invalid CCAvenue webhook payload');
  }
}

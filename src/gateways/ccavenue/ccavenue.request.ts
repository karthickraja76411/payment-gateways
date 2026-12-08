import { ValidationError } from '../../errors.js';
import { assertNonEmptyString, assertPositiveNumber } from '../../utils/validation.js';
import type { ResolvedCCAvenueConfig } from './ccavenue.config.js';
import { encryptPayload } from './ccavenue.crypto.js';
import { buildOptionalFields } from './ccavenue.fields.js';
import type { CCAvenueCreateOrderParams } from './ccavenue.types.js';

const MAX_MERCHANT_PARAMS = 5;
// CCAvenue: order_id is alphanumeric, up to 30 characters, with only - / _ as punctuation.
const ORDER_ID = /^[A-Za-z0-9\-/_]{1,30}$/;

/** CCAvenue takes major units with two decimals. */
export function formatAmount(amount: number): string {
  return amount.toFixed(2);
}

export interface OrderFields {
  order_id: string;
  /** Plain `merchant_data` fields shared by every integration. */
  fields: Record<string, string>;
}

/** Validates `params` and builds the order fields that every integration sends. */
export function buildOrderFields(params: CCAvenueCreateOrderParams, resolved: ResolvedCCAvenueConfig): OrderFields {
  assertPositiveNumber(params.amount, 'amount');
  const { currency } = params;
  assertNonEmptyString(currency, 'currency');

  const redirectUrl = params.callbackUrl ?? resolved.redirectUrl;
  assertNonEmptyString(redirectUrl, 'callbackUrl or config.redirectUrl');
  const cancelUrl = params.cancelUrl ?? resolved.cancelUrl ?? redirectUrl;

  const { order_id } = params;
  assertNonEmptyString(order_id, 'order_id');
  if (!ORDER_ID.test(order_id)) {
    throw new ValidationError('order_id must be 1-30 characters: letters, digits, hyphen, slash or underscore');
  }

  const fields: Record<string, string> = {
    merchant_id: resolved.merchantId,
    order_id,
    currency,
    amount: formatAmount(params.amount),
    redirect_url: redirectUrl,
    cancel_url: cancelUrl,
    language: resolved.language,
  };
  const optional = buildOptionalFields(params);
  const notes = Object.entries(params.notes ?? {});
  Object.assign(fields, optional);
  if (notes.length > MAX_MERCHANT_PARAMS) {
    throw new ValidationError(
      `CCAvenue supports at most ${MAX_MERCHANT_PARAMS} notes (merchant_param1-${MAX_MERCHANT_PARAMS})`,
    );
  }
  notes.forEach(([key, value], index) => {
    const text = String(value);
    // CCAvenue answers a "+" (seen in merchant_param5) with its generic "Oops" page and no reason.
    if (text.includes('+')) throw new ValidationError(`notes.${key} must not contain "+" (CCAvenue rejects it)`);
    fields[`merchant_param${index + 1}`] = text;
  });

  return { order_id, fields };
}

/** Serializes the fields as `k=v&...` and encrypts them into the `encRequest` value. */
export function encryptFields(fields: Record<string, string>, workingKey: string): string {
  const merchantData = Object.entries(fields)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return encryptPayload(merchantData, workingKey);
}

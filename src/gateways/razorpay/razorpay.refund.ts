import type { FetchRefundParams, RefundPaymentParams } from '../../interfaces/refund.interface.js';
import { omitUndefined } from '../../utils/object.js';
import { assertNonEmptyString, assertPositiveInteger } from '../../utils/validation.js';
import { razorpayRequest } from './razorpay.auth.js';
import type { ResolvedRazorpayConfig } from './razorpay.config.js';
import type { RazorpayRefundResponse } from './razorpay.types.js';

export function refundPayment(
  params: RefundPaymentParams,
  config: ResolvedRazorpayConfig,
): Promise<RazorpayRefundResponse> {
  assertNonEmptyString(params.paymentId, 'paymentId');
  if (params.amount !== undefined)
    assertPositiveInteger(params.amount, 'amount (in the smallest currency unit, e.g. paise)');
  if (params.idempotencyKey !== undefined) assertNonEmptyString(params.idempotencyKey, 'idempotencyKey');
  const body = omitUndefined({
    amount: params.amount,
    speed: params.speed,
    receipt: params.receipt,
    notes: params.notes,
  });
  return razorpayRequest(config, {
    method: 'POST',
    path: `/payments/${encodeURIComponent(params.paymentId)}/refund`,
    body,
    idempotencyKey: params.idempotencyKey,
  });
}

export function fetchRefund(
  params: FetchRefundParams,
  config: ResolvedRazorpayConfig,
): Promise<RazorpayRefundResponse> {
  assertNonEmptyString(params.refundId, 'refundId');
  return razorpayRequest(config, { method: 'GET', path: `/refunds/${encodeURIComponent(params.refundId)}` });
}

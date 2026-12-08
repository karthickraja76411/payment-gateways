import type { FetchOrderParams, FetchPaymentParams } from '../../interfaces/payment.interface.js';
import type { Checkout } from '../../interfaces/response.interface.js';
import { omitUndefined } from '../../utils/object.js';
import { assertNonEmptyString, assertPositiveInteger } from '../../utils/validation.js';
import { razorpayRequest } from './razorpay.auth.js';
import type { ResolvedRazorpayConfig } from './razorpay.config.js';
import { resolveIntegration } from './integrations/index.js';
import type {
  RazorpayCapturePaymentParams,
  RazorpayCreateOrderParams,
  RazorpayOrderResponse,
  RazorpayPaymentResponse,
} from './razorpay.types.js';

type Config = ResolvedRazorpayConfig;

function checkIdempotencyKey(key: string | undefined): void {
  if (key !== undefined) assertNonEmptyString(key, 'idempotencyKey');
}

export function createOrder(params: RazorpayCreateOrderParams, config: Config): Promise<RazorpayOrderResponse> {
  assertPositiveInteger(params.amount, 'amount (in the smallest currency unit, e.g. paise)');
  assertNonEmptyString(params.currency, 'currency');
  checkIdempotencyKey(params.idempotencyKey);
  const body = omitUndefined({
    amount: params.amount,
    currency: params.currency,
    receipt: params.receipt,
    notes: params.notes,
    partial_payment: params.partialPayment,
  });
  return razorpayRequest(config, { method: 'POST', path: '/orders', body, idempotencyKey: params.idempotencyKey });
}

/**
 * Creates the order and, when an integration is chosen (`params.integration`, else `config.integration`),
 * the browser instructions for it. The checkout input is dry-run first so a bad one creates no order.
 */
export async function createOrderWithCheckout(
  params: RazorpayCreateOrderParams,
  config: Config,
): Promise<{ order: RazorpayOrderResponse; checkout: Checkout | undefined }> {
  const kind = params.integration ?? config.integration;
  const integration = kind === undefined ? undefined : resolveIntegration(kind);
  integration?.createCheckout({
    order: { id: 'order_dry_run', amount: params.amount, currency: params.currency },
    params,
    config,
  });
  const order = await createOrder(params, config);
  const checkout = integration?.createCheckout({ order, params, config });
  return { order, checkout };
}

export function fetchOrder(params: FetchOrderParams, config: Config): Promise<RazorpayOrderResponse> {
  assertNonEmptyString(params.order_id, 'order_id');
  return razorpayRequest(config, { method: 'GET', path: `/orders/${encodeURIComponent(params.order_id)}` });
}

export function fetchPayment(params: FetchPaymentParams, config: Config): Promise<RazorpayPaymentResponse> {
  assertNonEmptyString(params.paymentId, 'paymentId');
  return razorpayRequest(config, { method: 'GET', path: `/payments/${encodeURIComponent(params.paymentId)}` });
}

/** Captures the full authorized amount, read from the payment itself. */
export async function capturePayment(
  params: RazorpayCapturePaymentParams,
  config: Config,
): Promise<RazorpayPaymentResponse> {
  assertNonEmptyString(params.paymentId, 'paymentId');
  if (params.currency !== undefined) assertNonEmptyString(params.currency, 'currency');
  checkIdempotencyKey(params.idempotencyKey);
  const authorized = await fetchPayment({ paymentId: params.paymentId }, config);
  return razorpayRequest(config, {
    method: 'POST',
    path: `/payments/${encodeURIComponent(params.paymentId)}/capture`,
    body: { amount: authorized.amount, currency: params.currency ?? authorized.currency },
    idempotencyKey: params.idempotencyKey,
  });
}

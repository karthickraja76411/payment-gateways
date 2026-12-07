import type {
  CapturePaymentParams,
  CreateOrderParams,
  FetchOrderParams,
  FetchPaymentParams,
  VerifyPaymentParams,
} from '../../interfaces/payment.interface.js';
import type { Order } from '../../interfaces/response.interface.js';
import { HttpError } from '../../http/http-error.js';
import { assertNonEmptyString, assertPositiveNumber, isNonEmptyString } from '../../utils/validation.js';
import { ccavenueRequest } from './ccavenue.auth.js';
import type { ResolvedCCAvenueConfig } from './ccavenue.config.js';
import { decryptCallback } from './ccavenue.crypto.js';
import { buildOrderFields, formatAmount } from './ccavenue.request.js';
import type { CCAvenueConfirmResponse, CCAvenueOrderStatusResponse } from './ccavenue.types.js';
import { resolveIntegration } from './integrations/index.js';

/**
 * CCAvenue has no server-side order creation: this builds the encrypted request for the chosen integration
 * (`params.integration`, else `config.integration`, else `checkout_form`). See `Order.checkout` for how the
 * browser must use it.
 */
export async function createOrder(params: CreateOrderParams, resolved: ResolvedCCAvenueConfig): Promise<Order> {
  const integration = resolveIntegration(params.integration ?? resolved.integration);
  const { orderId, fields } = buildOrderFields(params, resolved);
  const checkout = await integration.createCheckout({ fields, params, config: resolved });
  const { currency } = params;

  return {
    id: orderId,
    amount: params.amount,
    amountPaid: 0,
    amountDue: params.amount,
    currency,
    receipt: params.receipt ?? null,
    status: 'created',
    attempts: 0,
    notes: { ...params.notes },
    createdAt: new Date(),
    checkout,
    raw: checkout,
  };
}

function orderStatus(
  payload: Record<string, string>,
  config: ResolvedCCAvenueConfig,
): Promise<CCAvenueOrderStatusResponse> {
  return ccavenueRequest(config, {
    command: 'orderStatusTracker',
    payload,
    resultKey: 'Order_Status_Result',
    readOnly: true,
  });
}

export function fetchOrder(
  params: FetchOrderParams,
  config: ResolvedCCAvenueConfig,
): Promise<CCAvenueOrderStatusResponse> {
  assertNonEmptyString(params.orderId, 'orderId');
  return orderStatus({ order_no: params.orderId }, config);
}

/** `paymentId` is CCAvenue's reference number (the `tracking_id` in the callback). */
export function fetchPayment(
  params: FetchPaymentParams,
  config: ResolvedCCAvenueConfig,
): Promise<CCAvenueOrderStatusResponse> {
  assertNonEmptyString(params.paymentId, 'paymentId');
  return orderStatus({ reference_no: params.paymentId }, config);
}

/** Confirms (captures) a pre-authorized order, then returns its refreshed status. */
export async function capturePayment(
  params: CapturePaymentParams,
  config: ResolvedCCAvenueConfig,
): Promise<CCAvenueOrderStatusResponse> {
  assertNonEmptyString(params.paymentId, 'paymentId');
  const amount = Number((await fetchPayment({ paymentId: params.paymentId }, config)).order_amt ?? 0);
  assertPositiveNumber(amount, 'amount');
  const result = await ccavenueRequest<CCAvenueConfirmResponse>(config, {
    command: 'confirmOrder',
    payload: { order_List: [{ reference_no: params.paymentId, amount: formatAmount(amount) }] },
    resultKey: 'Order_Result',
  });
  if (Number(result.failed_count ?? 0) > 0) {
    throw new HttpError('CCAvenue: failed to confirm the order', 200, result);
  }
  return fetchPayment({ paymentId: params.paymentId }, config);
}

/**
 * Checks the callback: `signature` is the `encResponse` posted to the redirect URL. Authenticity rests on it
 * decrypting with the working key; the order and tracking ids must match and the payment must have succeeded.
 * When `amount` or `currency` are given they must match too (CCAvenue asks merchants to validate both).
 * The scheme has no MAC or nonce, so confirm with `fetchOrder` before fulfilling to rule out replays.
 * Returns false for missing values.
 */
export function verifyPaymentSignature(params: VerifyPaymentParams, config: ResolvedCCAvenueConfig): boolean {
  const { orderId, paymentId, signature, amount, currency } = params;
  if (!isNonEmptyString(orderId) || !isNonEmptyString(paymentId) || !isNonEmptyString(signature)) return false;
  try {
    const payload = decryptCallback(signature, config.workingKey);
    if (amount !== undefined && payload.amount !== formatAmount(amount)) return false;
    if (currency !== undefined && payload.currency !== currency) return false;
    return payload.order_id === orderId && payload.tracking_id === paymentId && payload.order_status === 'Success';
  } catch {
    return false;
  }
}

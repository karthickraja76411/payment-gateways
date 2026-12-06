import { randomBytes } from 'node:crypto';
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
import { ValidationError } from '../../errors.js';
import { ccavenueRequest } from './ccavenue.auth.js';
import type { ResolvedCCAvenueConfig } from './ccavenue.config.js';
import { decryptCallback, encryptPayload } from './ccavenue.crypto.js';
import type { CCAvenueCheckout, CCAvenueConfirmResponse, CCAvenueOrderStatusResponse } from './ccavenue.types.js';

const MAX_MERCHANT_PARAMS = 5;

/** CCAvenue takes major units with two decimals. */
export function formatAmount(amount: number): string {
  return amount.toFixed(2);
}

/**
 * CCAvenue has no server-side order creation: this builds the encrypted checkout request.
 * POST `checkout.encRequest` and `checkout.accessCode` to `checkout.url` from the customer's browser.
 */
export function createOrder(params: CreateOrderParams, resolved: ResolvedCCAvenueConfig): Order {
  assertPositiveNumber(params.amount, 'amount');
  const { currency } = params;
  assertNonEmptyString(currency, 'currency');

  const redirectUrl = params.callbackUrl ?? resolved.redirectUrl;
  assertNonEmptyString(redirectUrl, 'callbackUrl or config.redirectUrl');
  const cancelUrl = params.cancelUrl ?? resolved.cancelUrl ?? redirectUrl;

  const orderId = params.receipt ?? `ord_${randomBytes(12).toString('hex')}`;
  assertNonEmptyString(orderId, 'receipt');

  const fields: Record<string, string> = {
    merchant_id: resolved.merchantId,
    order_id: orderId,
    currency,
    amount: formatAmount(params.amount),
    redirect_url: redirectUrl,
    cancel_url: cancelUrl,
    language: resolved.language,
  };
  const notes = Object.entries(params.notes ?? {});
  if (notes.length > MAX_MERCHANT_PARAMS) {
    throw new ValidationError(
      `CCAvenue supports at most ${MAX_MERCHANT_PARAMS} notes (merchant_param1-${MAX_MERCHANT_PARAMS})`,
    );
  }
  notes.forEach(([, value], index) => {
    fields[`merchant_param${index + 1}`] = String(value);
  });

  const merchantData = Object.entries(fields)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  const checkout: CCAvenueCheckout = {
    url: resolved.checkoutUrl,
    encRequest: encryptPayload(merchantData, resolved.workingKey),
    accessCode: resolved.accessCode,
  };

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
 * The scheme has no MAC or nonce, so confirm with `fetchOrder` before fulfilling to rule out replays.
 * Returns false for missing values.
 */
export function verifyPaymentSignature(params: VerifyPaymentParams, config: ResolvedCCAvenueConfig): boolean {
  const { orderId, paymentId, signature } = params;
  if (!isNonEmptyString(orderId) || !isNonEmptyString(paymentId) || !isNonEmptyString(signature)) return false;
  try {
    const payload = decryptCallback(signature, config.workingKey);
    return payload.order_id === orderId && payload.tracking_id === paymentId && payload.order_status === 'Success';
  } catch {
    return false;
  }
}

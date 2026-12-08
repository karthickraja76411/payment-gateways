import type { CapturePaymentParams, FetchOrderParams, FetchPaymentParams } from '../../interfaces/payment.interface.js';
import type { Order } from '../../interfaces/response.interface.js';
import { HttpError } from '../../http/http-error.js';
import { assertNonEmptyString, assertPositiveNumber } from '../../utils/validation.js';
import { ccavenueRequest } from './ccavenue.auth.js';
import type { ResolvedCCAvenueConfig } from './ccavenue.config.js';
import { buildOrderFields, formatAmount } from './ccavenue.request.js';
import type {
  CCAvenueConfirmResponse,
  CCAvenueCreateOrderParams,
  CCAvenueOrderStatusResponse,
} from './ccavenue.types.js';
import { resolveIntegration } from './integrations/index.js';

/**
 * CCAvenue has no server-side order creation: this builds the encrypted request for the chosen integration
 * (`params.integration`, else `config.integration`, else `checkout_form`). See `Order.checkout` for how the
 * browser must use it.
 */
export async function createOrder(params: CCAvenueCreateOrderParams, resolved: ResolvedCCAvenueConfig): Promise<Order> {
  const integration = resolveIntegration(params.integration ?? resolved.integration);
  const { order_id, fields } = buildOrderFields(params, resolved);
  const checkout = await integration.createCheckout({ fields, params, config: resolved });
  const { currency } = params;

  return {
    id: order_id,
    amount: params.amount,
    amountPaid: 0,
    amountDue: params.amount,
    currency,
    receipt: null,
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
  assertNonEmptyString(params.order_id, 'order_id');
  return orderStatus({ order_no: params.order_id }, config);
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

import type { CCAvenueIntegration, CCAvenuePaymentDetails } from '../gateways/ccavenue/ccavenue.types.js';

export type Notes = Record<string, string | number>;

export interface CreateOrderParams {
  /** Sent to the gateway as-is. */
  amount: number;
  currency: string;
  receipt?: string | undefined;
  notes?: Notes | undefined;
  partialPayment?: boolean | undefined;
  /** CCAvenue only: URL the customer is redirected to after payment; defaults to `config.redirectUrl`. */
  callbackUrl?: string | undefined;
  /** CCAvenue only: URL for cancelled payments; defaults to `config.cancelUrl`. */
  cancelUrl?: string | undefined;
  /** CCAvenue only: `checkout_form`, `iframe`, `custom_checkout` or `direct`; defaults to `config.integration`, then `checkout_form`. */
  integration?: CCAvenueIntegration | undefined;
  /** CCAvenue only, required for `custom_checkout` and `direct`: the payment instrument the customer chose. */
  paymentDetails?: CCAvenuePaymentDetails | undefined;
  /** CCAvenue `direct` only: device the customer pays from (`device_parameter`). */
  device?: 'MOB' | 'PC' | undefined;
  /** Razorpay only: sent as X-Razorpay-Idempotency-Key; makes retrying the POST safe. */
  idempotencyKey?: string | undefined;
}

export interface FetchOrderParams {
  orderId: string;
}

export interface VerifyPaymentParams {
  orderId: string;
  paymentId: string;
  signature: string;
  /** CCAvenue only: when set, the callback's amount must equal it (CCAvenue asks merchants to validate it). */
  amount?: number | undefined;
  /** CCAvenue only: when set, the callback's currency must equal it. */
  currency?: string | undefined;
}

export interface FetchPaymentParams {
  paymentId: string;
}

export interface CapturePaymentParams {
  paymentId: string;
  /** Razorpay only: defaults to the authorized payment's currency. */
  currency?: string | undefined;
  /** Razorpay only: sent as X-Razorpay-Idempotency-Key; makes retrying the POST safe. */
  idempotencyKey?: string | undefined;
}

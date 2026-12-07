import type { CCAvenueIntegration, CCAvenuePaymentDetails } from '../gateways/ccavenue/ccavenue.types.js';
import type {
  RazorpayCheckoutParams,
  RazorpayIntegration,
  RazorpayPaymentDetails,
} from '../gateways/razorpay/razorpay.types.js';

export type Notes = Record<string, string | number>;

/** Methods a checkout may offer; `card` is credit and debit, `credit_card` / `debit_card` narrow it. */
export type PaymentType = 'card' | 'credit_card' | 'debit_card' | 'upi' | 'netbanking' | 'wallet';

export interface CreateOrderParams {
  /** Sent to the gateway as-is. */
  amount: number;
  currency: string;
  receipt?: string | undefined;
  notes?: Notes | undefined;
  partialPayment?: boolean | undefined;
  /**
   * URL the customer is redirected to after payment. CCAvenue: defaults to `config.redirectUrl`.
   * Razorpay: required for `hosted` and `embedded`, optional for `standard` and `custom`.
   */
  callbackUrl?: string | undefined;
  /** URL for cancelled payments. CCAvenue: defaults to `config.cancelUrl`. Razorpay: `standard` and `hosted`, with `callbackUrl`. */
  cancelUrl?: string | undefined;
  /**
   * CCAvenue: `checkout_form`, `iframe`, `custom_checkout` or `direct`; defaults to `config.integration`, then `checkout_form`.
   * Razorpay: `standard`, `hosted`, `embedded` or `custom`; defaults to `config.integration`, and without either no `checkout` is returned.
   */
  integration?: CCAvenueIntegration | RazorpayIntegration | undefined;
  /** Razorpay only: display settings and prefilled customer details for the chosen integration. */
  razorpayCheckout?: RazorpayCheckoutParams | undefined;
  /**
   * The only methods to offer; omit or pass `[]` to show all.
   * Razorpay: `standard` shows just these; `embedded` and `custom` reject a `razorpayPaymentDetails` outside them; `hosted` cannot restrict and rejects it.
   * CCAvenue: `checkout_form` and `iframe` take a single type (CCAvenue limits its page to one option); `custom_checkout` and `direct` reject a `paymentDetails` outside the list.
   */
  paymentTypes?: PaymentType[] | undefined;
  /** Razorpay `embedded` and `custom` only: the payment instrument the customer chose. */
  razorpayPaymentDetails?: RazorpayPaymentDetails | undefined;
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

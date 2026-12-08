import type { HttpTransport } from '../../http/http-client.js';
import type { CapturePaymentParams, CreateOrderBase, PaymentType } from '../../interfaces/payment.interface.js';
import type { Checkout } from '../../interfaces/response.interface.js';

/**
 * How the customer pays:
 * - `standard`: Razorpay's popup (checkout.js); the browser loads the script and opens it with `checkout.options`.
 * - `hosted`: the browser POSTs `checkout.fields` to Razorpay's hosted checkout page (full-page redirect).
 * - `embedded`: razorpay.js with your own page choosing the method; Razorpay redirects back to `callbackUrl`.
 * - `custom`: razorpay.js with your own page; the result comes back to a JS handler or to `callbackUrl`.
 */
export type RazorpayIntegration = 'standard' | 'hosted' | 'embedded' | 'custom';

/** Display settings shared by every integration; per-order values override `config.checkout`. */
export interface RazorpayCheckoutBranding {
  /** Business name shown on the checkout form; required for `standard` and `hosted`. */
  name?: string | undefined;
  description?: string | undefined;
  /** Logo URL (or base64 string). */
  image?: string | undefined;
  /** Hex colour of the checkout theme (`standard` only). */
  themeColor?: string | undefined;
}

export interface RazorpayPrefill {
  name?: string | undefined;
  /** Required for `hosted`, `embedded` and `custom`. */
  email?: string | undefined;
  /** Required for `hosted`, `embedded` and `custom`. */
  contact?: string | undefined;
  /** Opens the form on one method (`standard` and `hosted`). */
  method?: 'card' | 'netbanking' | 'wallet' | 'upi' | 'paylater' | 'emi' | undefined;
}

export interface RazorpayCheckoutParams extends RazorpayCheckoutBranding {
  prefill?: RazorpayPrefill | undefined;
}

/**
 * Instrument chosen on your own page (`embedded` and `custom`). `bank`, `wallet` and `provider` are codes from
 * the methods Razorpay enables for your account (`razorpay.once('ready', r => r.methods)`).
 * Card data passing through your server brings PCI DSS obligations.
 */
export type RazorpayPaymentDetails =
  | {
      type: 'card';
      /** Unformatted card number. */
      number: string;
      /** Cardholder name. */
      name: string;
      /** `MM`. */
      expiryMonth: string;
      /** `YY`. */
      expiryYear: string;
      /** Omit for tokenised cards. */
      cvv?: string | undefined;
      /** Months of the plan; sends the payment as `emi`. */
      emiDuration?: number | undefined;
    }
  | { type: 'netbanking'; bank: string }
  | { type: 'wallet'; wallet: string }
  | { type: 'upi'; vpa: string }
  | { type: 'cardless_emi' | 'paylater'; provider: string };

/** Same as `Order.checkout`; narrow on `integration` to see how each variant is used. */
export type RazorpayCheckout = Checkout;

export interface RazorpayCreateOrderParams extends CreateOrderBase {
  /** Your reference for the order. */
  receipt?: string | undefined;
  partialPayment?: boolean | undefined;
  /** Defaults to `config.integration`; without either, no `checkout` is returned. */
  integration?: RazorpayIntegration | undefined;
  /** Where Razorpay redirects after payment: required for `hosted` and `embedded`, optional for `standard` and `custom`. */
  callbackUrl?: string | undefined;
  /** `standard` and `hosted`, with `callbackUrl`. */
  cancelUrl?: string | undefined;
  /**
   * The only methods to offer; omit or pass `[]` to show all. `standard` shows just these; `embedded` and `custom`
   * reject a `razorpayPaymentDetails` outside them; `hosted` cannot restrict and rejects it.
   */
  paymentTypes?: PaymentType[] | undefined;
  /** Display settings and prefilled customer details for the chosen integration. */
  razorpayCheckout?: RazorpayCheckoutParams | undefined;
  /** `embedded` and `custom` only: the payment instrument the customer chose. */
  razorpayPaymentDetails?: RazorpayPaymentDetails | undefined;
  /** Sent as X-Razorpay-Idempotency-Key; makes retrying the POST safe. */
  idempotencyKey?: string | undefined;
}

export interface RazorpayCapturePaymentParams extends CapturePaymentParams {
  /** Defaults to the authorized payment's currency. */
  currency?: string | undefined;
  /** Sent as X-Razorpay-Idempotency-Key; makes retrying the POST safe. */
  idempotencyKey?: string | undefined;
}

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  /** Default integration for `createOrder`; when unset, `createOrder` returns no `checkout`. Can be overridden per order. */
  integration?: RazorpayIntegration | undefined;
  /** Default display settings for the checkout. */
  checkout?: RazorpayCheckoutBranding | undefined;
  baseUrl?: string | undefined;
  /** Request timeout in milliseconds. */
  timeout?: number | undefined;
  /** Retries for GET requests (and POSTs carrying an idempotency key); other writes are never retried unless set. */
  retries?: number | undefined;
  /** Replaces the built-in axios transport (proxies, custom agents, tests). */
  httpClient?: HttpTransport | undefined;
}

type RazorpayNotes = Record<string, unknown> | unknown[];

export interface RazorpayOrderResponse {
  id: string;
  entity: 'order';
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string | null;
  status: 'created' | 'attempted' | 'paid';
  attempts: number;
  notes: RazorpayNotes;
  created_at: number;
}

export interface RazorpayPaymentResponse {
  id: string;
  entity: 'payment';
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  order_id: string | null;
  method: string | null;
  amount_refunded: number;
  captured: boolean;
  description: string | null;
  email: string | null;
  contact: string | null;
  error_code: string | null;
  error_description: string | null;
  notes: RazorpayNotes;
  created_at: number;
}

export interface RazorpayErrorResponse {
  error: {
    code: string;
    description: string;
    source?: string;
    step?: string;
    reason?: string;
    field?: string;
  };
}

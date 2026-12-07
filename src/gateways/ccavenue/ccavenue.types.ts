import type { HttpTransport } from '../../http/http-client.js';
import type { Checkout } from '../../interfaces/response.interface.js';

/**
 * How the customer pays (CCAvenue Integration Document v3.1):
 * - `checkout_form`: billing page. The browser POSTs the encrypted request to CCAvenue (full-page redirect).
 * - `iframe`: the same hosted page, loaded by GET inside an iframe on your site.
 * - `custom_checkout`: your own form collects the payment details; the browser POSTs them (encrypted) to CCAvenue.
 * - `direct`: Direct Connect. Your server asks CCAvenue for the bank payload and the browser is then sent
 *   straight to the bank's authentication page, bypassing CCAvenue.
 */
export type CCAvenueIntegration = 'checkout_form' | 'iframe' | 'custom_checkout' | 'direct';

/**
 * Instrument chosen on your own payment page (`custom_checkout` and `direct`). Names such as `cardName` and
 * `bankName` must be taken from the options CCAvenue returns for your account (`command=getJsonData`).
 * `dataAccept` is the `data_accept` value derived from that list: `Y` when the option's `dataAcceptedAt`
 * is `CCAvenue`, otherwise `N`.
 */
export type CCAvenuePaymentDetails = { dataAccept: 'Y' | 'N' } & (
  | {
      type: 'card';
      /** Defaults to `credit`. */
      cardType?: 'credit' | 'debit' | undefined;
      /** Card scheme as CCAvenue names it, e.g. `Visa`, `MasterCard`. */
      cardName: string;
      cardNumber: string;
      /** `MM`. */
      expiryMonth: string;
      /** `YYYY`. */
      expiryYear: string;
      cvv: string;
      issuingBank?: string | undefined;
    }
  | { type: 'netbanking'; bankName: string }
  | { type: 'cashcard'; cardName: string }
  | { type: 'mobile'; cardName: string; mobileNo: string }
  // Not covered by the v3.1 document; the codes follow CCAvenue's current kits.
  | { type: 'upi'; vpa: string }
  | { type: 'wallet'; walletName: string }
);

export interface CCAvenueConfig {
  merchantId: string;
  accessCode: string;
  /** Used for AES encryption of requests and decryption of responses. */
  workingKey: string;
  /** Default URL CCAvenue posts the encrypted response to; can be overridden per order. */
  redirectUrl?: string | undefined;
  /** Default URL for cancelled payments; can be overridden per order. */
  cancelUrl?: string | undefined;
  /** Checkout page language; defaults to EN. */
  language?: string | undefined;
  /** Default integration for `createOrder`; defaults to `checkout_form`. Can be overridden per order. */
  integration?: CCAvenueIntegration | undefined;
  /** Use CCAvenue's test environment. */
  sandbox?: boolean | undefined;
  /** Overrides the API host (the checkout host is chosen by `sandbox`). */
  baseUrl?: string | undefined;
  /** Request timeout in milliseconds. */
  timeout?: number | undefined;
  /** Retries for GET requests; write requests are never retried unless set explicitly. */
  retries?: number | undefined;
  /** Replaces the built-in axios transport (proxies, custom agents, tests). */
  httpClient?: HttpTransport | undefined;
}

/** Same as `Order.checkout`; narrow on `integration` to see how each variant is used. */
export type CCAvenueCheckout = Checkout;

/** Fields of the DoWebTrans orderStatusTracker result that this package reads. */
export interface CCAvenueOrderStatusResponse {
  status?: number | string;
  error_code?: string;
  error_desc?: string;
  reference_no?: string;
  order_no?: string;
  order_currncy?: string;
  order_amt?: string | number;
  order_date_time?: string;
  order_status?: string;
  order_bank_ref_no?: string;
  order_bank_response?: string;
  order_card_name?: string;
  order_bill_email?: string;
  order_bill_tel?: string;
  order_notes?: string;
  [key: string]: unknown;
}

export interface CCAvenueRefundResponse {
  refund_status?: number | string;
  reason?: string;
  [key: string]: unknown;
}

export interface CCAvenueConfirmResponse {
  success_count?: number;
  failed_count?: number;
  failed_List?: unknown[];
  [key: string]: unknown;
}

/** Decrypted `encResponse` posted to the redirect URL (and to the webhook URL). */
export interface CCAvenueCallbackPayload {
  order_id?: string;
  tracking_id?: string;
  bank_ref_no?: string;
  order_status?: string;
  failure_message?: string;
  payment_mode?: string;
  card_name?: string;
  status_code?: string;
  status_message?: string;
  currency?: string;
  amount?: string;
  billing_email?: string;
  billing_tel?: string;
  merchant_param1?: string;
  merchant_param2?: string;
  merchant_param3?: string;
  merchant_param4?: string;
  merchant_param5?: string;
  trans_date?: string;
  [key: string]: string | undefined;
}

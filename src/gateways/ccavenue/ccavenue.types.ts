import type { HttpTransport } from '../../http/http-client.js';
import type { CreateOrderBase, PaymentType } from '../../interfaces/payment.interface.js';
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

/**
 * Optional `createOrder` fields, named as in CCAvenue's integration kit. All are strings; max lengths follow the
 * kit. The required ones are `amount`, `currency`, `order_id`, a redirect URL (`callbackUrl` or `config.redirectUrl`)
 * and the config credentials; `cancelUrl` and `language` fall back to config defaults.
 */
export interface CCAvenueOrderFields {
  /** Numeric transaction id, up to 30 digits; omitted from the request when not given. */
  tid?: string | undefined;
  /** Checkout page language, two letters such as `EN`; defaults to `config.language`. */
  language?: string | undefined;
  /** Promo code, up to 20 characters. */
  promo_code?: string | undefined;
  /** Vault customer identifier, up to 30 characters. */
  customer_identifier?: string | undefined;
  /** Billing name, up to 60 characters. */
  billing_name?: string | undefined;
  /** Billing address, up to 150 characters. */
  billing_address?: string | undefined;
  /** Billing city, up to 30 characters. */
  billing_city?: string | undefined;
  /** Billing state, up to 30 characters. */
  billing_state?: string | undefined;
  /** Billing zip, up to 15 letters, digits, spaces or hyphens. */
  billing_zip?: string | undefined;
  /** Billing country, up to 50 characters. */
  billing_country?: string | undefined;
  /** Billing phone, up to 20 digits, spaces or hyphens. */
  billing_tel?: string | undefined;
  /** Billing email, up to 70 characters. */
  billing_email?: string | undefined;
  /** Shipping name, up to 60 characters. */
  delivery_name?: string | undefined;
  /** Shipping address, up to 150 characters. */
  delivery_address?: string | undefined;
  /** Shipping city, up to 30 characters. */
  delivery_city?: string | undefined;
  /** Shipping state, up to 30 characters. */
  delivery_state?: string | undefined;
  /** Shipping zip, up to 15 letters, digits, spaces or hyphens. */
  delivery_zip?: string | undefined;
  /** Shipping country, up to 50 characters. */
  delivery_country?: string | undefined;
  /** Shipping phone, up to 20 digits, spaces or hyphens. */
  delivery_tel?: string | undefined;
}

export interface CCAvenueCreateOrderParams extends CreateOrderBase, CCAvenueOrderFields {
  /** Becomes `order_id`, 1-30 characters (letters, digits, `-`, `/`, `_`). CCAvenue does not check its uniqueness. */
  order_id: string;
  /** Defaults to `config.integration`, then `checkout_form`. */
  integration?: CCAvenueIntegration | undefined;
  /** Defaults to `config.redirectUrl`. */
  callbackUrl?: string | undefined;
  /** Defaults to `config.cancelUrl`. */
  cancelUrl?: string | undefined;
  /**
   * The only methods to offer; omit or pass `[]` to show all. `checkout_form` and `iframe` take a single type
   * (CCAvenue limits its page to one option); `custom_checkout` and `direct` reject a `paymentDetails` outside the list.
   */
  paymentTypes?: PaymentType[] | undefined;
  /** Required for `custom_checkout` and `direct`: the payment instrument the customer chose. */
  paymentDetails?: CCAvenuePaymentDetails | undefined;
  /** `direct` only: device the customer pays from (`device_parameter`). */
  device?: 'MOB' | 'PC' | undefined;
}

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

export interface CCAvenueConfirmResponse {
  success_count?: number;
  failed_count?: number;
  failed_List?: unknown[];
  [key: string]: unknown;
}

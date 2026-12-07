export type OrderStatus = 'created' | 'attempted' | 'paid';
export type PaymentStatus = 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
export type RefundStatus = 'pending' | 'processed' | 'failed';

/** Browser POST of the encrypted request to CCAvenue (`checkout_form`, `custom_checkout`) or the iframe GET. */
export interface EncryptedCheckout {
  integration: 'checkout_form' | 'iframe' | 'custom_checkout';
  /** `POST` for `checkout_form` and `custom_checkout`; `GET` for `iframe`. */
  method: 'POST' | 'GET';
  /** POST target, or for `iframe` the complete URL to use as the iframe `src` (already carries the fields below). */
  url: string;
  encRequest: string;
  accessCode: string;
}

/** Direct Connect: submit `fields` to the bank's `url` (the bank authentication page) from the browser. */
export interface DirectCheckout {
  integration: 'direct';
  method: 'POST' | 'GET';
  url: string;
  fields: Record<string, string>;
}

/** How the customer's browser must start a CCAvenue payment; `integration` tells which. */
export type Checkout = EncryptedCheckout | DirectCheckout;

/** Amounts are returned exactly as the gateway reports them. */
export interface Order {
  id: string;
  amount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  receipt: string | null;
  status: OrderStatus;
  attempts: number;
  notes: Record<string, unknown>;
  createdAt: Date;
  /** Set by gateways without server-side orders (CCAvenue): POST these fields from the customer's browser. */
  checkout?: Checkout | undefined;
  raw: unknown;
}

export interface PaymentDetails {
  id: string;
  orderId: string | null;
  amount: number;
  amountRefunded: number;
  currency: string;
  status: PaymentStatus;
  method: string | null;
  captured: boolean;
  email: string | null;
  contact: string | null;
  description: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  notes: Record<string, unknown>;
  createdAt: Date;
  raw: unknown;
}

export interface RefundDetails {
  id: string;
  paymentId: string;
  amount: number;
  currency: string;
  status: RefundStatus;
  receipt: string | null;
  notes: Record<string, unknown>;
  createdAt: Date;
  raw: unknown;
}

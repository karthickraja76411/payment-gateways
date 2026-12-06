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

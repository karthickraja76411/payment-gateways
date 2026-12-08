export type Notes = Record<string, string | number>;

/** Methods a checkout may offer; `card` is credit and debit, `credit_card` / `debit_card` narrow it. */
export type PaymentType = 'card' | 'credit_card' | 'debit_card' | 'upi' | 'netbanking' | 'wallet';

/** Fields every gateway takes; each gateway adds its own (see `CCAvenueCreateOrderParams`, `RazorpayCreateOrderParams`). */
export interface CreateOrderBase {
  /** Sent to the gateway as-is. */
  amount: number;
  currency: string;
  notes?: Notes | undefined;
}

export interface FetchOrderParams {
  order_id: string;
}

export interface FetchPaymentParams {
  paymentId: string;
}

export interface CapturePaymentParams {
  paymentId: string;
}

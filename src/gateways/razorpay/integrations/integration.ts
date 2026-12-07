import type { CreateOrderParams } from '../../../interfaces/payment.interface.js';
import type { Checkout } from '../../../interfaces/response.interface.js';
import type { ResolvedRazorpayConfig } from '../razorpay.config.js';
import type { RazorpayIntegration } from '../razorpay.types.js';

export interface IntegrationInput {
  order: { id: string; amount: number; currency: string };
  params: CreateOrderParams;
  config: ResolvedRazorpayConfig;
}

/** One way of starting a Razorpay payment: turns an order into the instructions for the browser. */
export interface CheckoutIntegration {
  readonly kind: RazorpayIntegration;
  /** Pure; throws `ValidationError` for unusable input, so it can be dry-run before the order exists. */
  createCheckout(input: IntegrationInput): Checkout;
}

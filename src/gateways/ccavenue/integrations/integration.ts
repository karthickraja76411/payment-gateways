import type { CreateOrderParams } from '../../../interfaces/payment.interface.js';
import type { Checkout } from '../../../interfaces/response.interface.js';
import type { ResolvedCCAvenueConfig } from '../ccavenue.config.js';
import type { CCAvenueIntegration } from '../ccavenue.types.js';

export interface IntegrationInput {
  /** Order fields already validated by `buildOrderFields`; strategies add their own and encrypt. */
  fields: Record<string, string>;
  params: CreateOrderParams;
  config: ResolvedCCAvenueConfig;
}

/** One way of starting a CCAvenue payment: turns order fields into the instructions for the browser. */
export interface CheckoutIntegration {
  readonly kind: CCAvenueIntegration;
  createCheckout(input: IntegrationInput): Promise<Checkout>;
}

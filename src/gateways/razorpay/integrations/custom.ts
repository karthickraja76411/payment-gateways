import type { CheckoutIntegration } from './integration.js';
import { libraryCheckout } from './library.js';

/** Custom Checkout: your own UI; the result reaches a `payment.success` handler, or `callbackUrl` when set. */
export const customIntegration: CheckoutIntegration = {
  kind: 'custom',
  createCheckout(input) {
    return libraryCheckout('custom', input, input.params.callbackUrl);
  },
};

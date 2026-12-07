import { requireUrl } from './checkout-fields.js';
import type { CheckoutIntegration } from './integration.js';
import { libraryCheckout } from './library.js';

/** Embedded Checkout: your page picks the method and razorpay.js redirects the browser to `callbackUrl`. */
export const embeddedIntegration: CheckoutIntegration = {
  kind: 'embedded',
  createCheckout(input) {
    return libraryCheckout('embedded', input, requireUrl(input.params.callbackUrl, 'callbackUrl'));
  },
};

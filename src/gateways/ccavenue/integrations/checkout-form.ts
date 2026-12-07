import { encryptFields } from '../ccavenue.request.js';
import type { CheckoutIntegration } from './integration.js';

/** Billing page, full-page redirect: the browser POSTs `encRequest` and `access_code` to `checkout.url`. */
export const checkoutFormIntegration: CheckoutIntegration = {
  kind: 'checkout_form',
  createCheckout({ fields, config }) {
    return Promise.resolve({
      integration: 'checkout_form',
      method: 'POST',
      url: config.checkoutUrl,
      encRequest: encryptFields(fields, config.workingKey),
      accessCode: config.accessCode,
    });
  },
};

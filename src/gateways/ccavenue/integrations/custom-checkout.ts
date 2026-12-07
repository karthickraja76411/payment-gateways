import { encryptFields } from '../ccavenue.request.js';
import type { CheckoutIntegration } from './integration.js';
import { paymentFields } from './payment-fields.js';

/**
 * Custom checkout (seamless): your page collects the payment details and the browser POSTs them (encrypted)
 * to `checkout.url`. Card data passes through your server, which brings PCI DSS obligations.
 */
export const customCheckoutIntegration: CheckoutIntegration = {
  kind: 'custom_checkout',
  createCheckout({ fields, params, config }) {
    return Promise.resolve({
      integration: 'custom_checkout',
      method: 'POST',
      url: config.checkoutUrl,
      encRequest: encryptFields({ ...fields, ...paymentFields(params.paymentDetails) }, config.workingKey),
      accessCode: config.accessCode,
    });
  },
};

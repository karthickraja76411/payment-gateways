import { encryptFields } from '../ccavenue.request.js';
import type { CheckoutIntegration } from './integration.js';
import { paymentOptionField } from './payment-types.js';

/** Billing page inside an iframe: `checkout.url` is the complete GET URL to use as the iframe `src`. */
export const iframeIntegration: CheckoutIntegration = {
  kind: 'iframe',
  createCheckout({ fields, params, config }) {
    // CCAvenue requires integration_type=iframe_normal inside the encrypted request for iframe checkout.
    const encRequest = encryptFields(
      { ...fields, ...paymentOptionField(params.paymentTypes), integration_type: 'iframe_normal' },
      config.workingKey,
    );
    // The v3.1 sample passes Merchant_Id; current kits pass access_code. Both are sent.
    const query = new URLSearchParams({ Merchant_Id: config.merchantId, encRequest, access_code: config.accessCode });
    return Promise.resolve({
      integration: 'iframe',
      method: 'GET',
      url: `${config.checkoutUrl}&${query.toString()}`,
      encRequest,
      accessCode: config.accessCode,
    });
  },
};

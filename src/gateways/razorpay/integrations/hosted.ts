import { RAZORPAY_HOSTED_CHECKOUT_URL } from '../../../constants/gateway.constants.js';
import { ValidationError } from '../../../errors.js';
import { omitUndefined } from '../../../utils/object.js';
import { resolvePaymentTypes } from '../../../utils/payment-types.js';
import { optionalUrl, requireContact, requireName, requireUrl, resolveBranding } from './checkout-fields.js';
import type { CheckoutIntegration } from './integration.js';

/** Hosted Checkout: the browser POSTs `fields` to Razorpay's checkout page and returns to `callback_url`. */
export const hostedIntegration: CheckoutIntegration = {
  kind: 'hosted',
  createCheckout({ order, params, config }) {
    // The hosted form has no documented field for restricting methods, so refuse rather than show them all.
    if (resolvePaymentTypes(params.paymentTypes) !== undefined) {
      throw new ValidationError(
        'paymentTypes is not supported by the hosted integration; use standard, embedded or custom',
      );
    }
    const branding = resolveBranding(params, config);
    const prefill = params.razorpayCheckout?.prefill;
    const { email, contact } = requireContact(prefill);

    const fields: Record<string, string> = omitUndefined({
      key_id: config.keyId,
      order_id: order.id,
      amount: String(order.amount),
      currency: order.currency,
      name: requireName(branding),
      description: branding.description,
      image: branding.image,
      'prefill[name]': prefill?.name,
      'prefill[email]': email,
      'prefill[contact]': contact,
      'prefill[method]': prefill?.method,
      callback_url: requireUrl(params.callbackUrl, 'callbackUrl'),
      cancel_url: optionalUrl(params.cancelUrl, 'cancelUrl'),
    }) as Record<string, string>;
    for (const [key, value] of Object.entries(params.notes ?? {})) fields[`notes[${key}]`] = String(value);

    return { integration: 'hosted', method: 'POST', url: RAZORPAY_HOSTED_CHECKOUT_URL, fields };
  },
};

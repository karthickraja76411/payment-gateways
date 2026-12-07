import { RAZORPAY_CHECKOUT_JS_URL } from '../../../constants/gateway.constants.js';
import { ValidationError } from '../../../errors.js';
import { omitUndefined } from '../../../utils/object.js';
import { resolvePaymentTypes } from '../../../utils/payment-types.js';
import { optionalUrl, requireName, resolveBranding } from './checkout-fields.js';
import type { CheckoutIntegration } from './integration.js';
import { displayConfig } from './payment-types.js';

/** Standard Checkout: Razorpay's popup, opened by checkout.js with the returned `options`. */
export const standardIntegration: CheckoutIntegration = {
  kind: 'standard',
  createCheckout({ order, params, config }) {
    const branding = resolveBranding(params, config);
    const callbackUrl = optionalUrl(params.callbackUrl, 'callbackUrl');
    const cancelUrl = optionalUrl(params.cancelUrl, 'cancelUrl');
    if (cancelUrl !== undefined && callbackUrl === undefined) {
      throw new ValidationError('cancelUrl requires callbackUrl');
    }
    const prefill = omitUndefined({ ...params.razorpayCheckout?.prefill });
    const paymentTypes = resolvePaymentTypes(params.paymentTypes);

    const options = omitUndefined({
      key: config.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.id,
      name: requireName(branding),
      description: branding.description,
      image: branding.image,
      prefill: Object.keys(prefill).length > 0 ? prefill : undefined,
      notes: params.notes,
      theme: branding.themeColor === undefined ? undefined : { color: branding.themeColor },
      config: paymentTypes && displayConfig(paymentTypes),
      // With a callback URL the result is POSTed there; otherwise the page supplies a `handler`.
      callback_url: callbackUrl,
      redirect: callbackUrl === undefined ? undefined : true,
      cancel_url: cancelUrl,
    });
    return { integration: 'standard', scriptUrl: RAZORPAY_CHECKOUT_JS_URL, options };
  },
};

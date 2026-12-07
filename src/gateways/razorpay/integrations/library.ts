import { RAZORPAY_CUSTOM_JS_URL } from '../../../constants/gateway.constants.js';
import type { LibraryCheckout } from '../../../interfaces/response.interface.js';
import { omitUndefined } from '../../../utils/object.js';
import { resolvePaymentTypes } from '../../../utils/payment-types.js';
import { optionalUrl, requireContact, resolveBranding } from './checkout-fields.js';
import type { IntegrationInput } from './integration.js';
import { paymentData } from './payment-data.js';
import { assertAllowed } from './payment-types.js';

/** Shared by `embedded` and `custom`: razorpay.js options plus the data for `razorpay.createPayment`. */
export function libraryCheckout(
  integration: LibraryCheckout['integration'],
  { order, params, config }: IntegrationInput,
  callbackUrl: string | undefined,
): LibraryCheckout {
  const branding = resolveBranding(params, config);
  const { email, contact } = requireContact(params.razorpayCheckout?.prefill);
  const callback = optionalUrl(callbackUrl, 'callbackUrl');
  const details = params.razorpayPaymentDetails;
  const methodFields = paymentData(details);
  if (details) assertAllowed(resolvePaymentTypes(params.paymentTypes), details);

  return {
    integration,
    scriptUrl: RAZORPAY_CUSTOM_JS_URL,
    options: omitUndefined({
      key: config.keyId,
      image: branding.image,
      // Card payments with customer fee bearer need a redirect; it also takes the result off the page.
      redirect: callback === undefined ? undefined : true,
    }),
    payment: omitUndefined({
      amount: order.amount,
      currency: order.currency,
      order_id: order.id,
      email,
      contact,
      notes: params.notes,
      callback_url: callback,
      ...methodFields,
    }),
  };
}

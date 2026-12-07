import { ValidationError } from '../../../errors.js';
import { omitUndefined } from '../../../utils/object.js';
import { assertNonEmptyString, assertPositiveInteger } from '../../../utils/validation.js';
import type { RazorpayPaymentDetails } from '../razorpay.types.js';

type Card = Extract<RazorpayPaymentDetails, { type: 'card' }>;

/** Messages never echo the values: they may be card data. */
function assertDigits(value: unknown, name: string, min: number, max: number): asserts value is string {
  if (typeof value !== 'string' || !new RegExp(`^\\d{${min},${max}}$`).test(value)) {
    throw new ValidationError(`razorpayPaymentDetails.${name} must be ${min === max ? min : `${min}-${max}`} digits`);
  }
}

function cardData(card: Card): Record<string, unknown> {
  assertDigits(card.number, 'number', 12, 19);
  assertNonEmptyString(card.name, 'razorpayPaymentDetails.name');
  assertDigits(card.expiryMonth, 'expiryMonth', 2, 2);
  if (Number(card.expiryMonth) < 1 || Number(card.expiryMonth) > 12) {
    throw new ValidationError('razorpayPaymentDetails.expiryMonth must be between 01 and 12');
  }
  assertDigits(card.expiryYear, 'expiryYear', 2, 2);
  // Tokenised cards take no CVV: it is omitted rather than sent empty.
  if (card.cvv !== undefined && card.cvv !== '') assertDigits(card.cvv, 'cvv', 3, 4);
  if (card.emiDuration !== undefined) assertPositiveInteger(card.emiDuration, 'razorpayPaymentDetails.emiDuration');
  return {
    method: card.emiDuration === undefined ? 'card' : 'emi',
    card: omitUndefined({
      number: card.number,
      name: card.name,
      expiry_month: card.expiryMonth,
      expiry_year: card.expiryYear,
      cvv: card.cvv === '' ? undefined : card.cvv,
    }),
    ...(card.emiDuration !== undefined && { emi_duration: card.emiDuration }),
  };
}

/** Maps the chosen instrument to the method fields of `razorpay.createPayment`. */
export function paymentData(details: RazorpayPaymentDetails | undefined): Record<string, unknown> {
  switch (details?.type) {
    case 'card':
      return cardData(details);
    case 'netbanking':
      assertNonEmptyString(details.bank, 'razorpayPaymentDetails.bank');
      return { method: 'netbanking', bank: details.bank };
    case 'wallet':
      assertNonEmptyString(details.wallet, 'razorpayPaymentDetails.wallet');
      return { method: 'wallet', wallet: details.wallet };
    case 'upi':
      assertNonEmptyString(details.vpa, 'razorpayPaymentDetails.vpa');
      return { method: 'upi', vpa: details.vpa };
    case 'cardless_emi':
    case 'paylater':
      assertNonEmptyString(details.provider, 'razorpayPaymentDetails.provider');
      return { method: details.type, provider: details.provider };
    default:
      throw new ValidationError('razorpayPaymentDetails is required for the embedded and custom integrations');
  }
}

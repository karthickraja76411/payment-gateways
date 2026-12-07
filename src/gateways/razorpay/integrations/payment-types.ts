import { ValidationError } from '../../../errors.js';
import type { PaymentType } from '../../../interfaces/payment.interface.js';
import type { RazorpayPaymentDetails } from '../razorpay.types.js';

/** `config.display` for checkout.js that shows only the chosen methods. */
export function displayConfig(types: readonly PaymentType[]): Record<string, unknown> {
  const cardTypes = types.includes('card')
    ? undefined
    : (['credit_card', 'debit_card'] as const).filter((t) => types.includes(t)).map((t) => t.slice(0, -5));

  const instruments: Record<string, unknown>[] = [];
  for (const type of types) {
    if (type === 'upi' || type === 'netbanking' || type === 'wallet') instruments.push({ method: type });
    else if (!instruments.some((i) => i['method'] === 'card')) {
      instruments.push(cardTypes === undefined ? { method: 'card' } : { method: 'card', types: cardTypes });
    }
  }
  return {
    display: {
      blocks: { selected: { name: 'Pay using', instruments } },
      sequence: ['block.selected'],
      preferences: { show_default_blocks: false },
    },
  };
}

/** For checkouts built on your own page: the chosen instrument must be one of the allowed types. */
export function assertAllowed(types: readonly PaymentType[] | undefined, details: RazorpayPaymentDetails): void {
  if (types === undefined) return;
  const method = details.type === 'card' && details.emiDuration !== undefined ? 'emi' : details.type;
  const allowed =
    method === 'card'
      ? types.some((t) => t === 'card' || t === 'credit_card' || t === 'debit_card')
      : (method === 'upi' || method === 'netbanking' || method === 'wallet') && types.includes(method);
  if (!allowed) throw new ValidationError(`razorpayPaymentDetails.type "${method}" is not in paymentTypes`);
}

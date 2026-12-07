import { ValidationError } from '../errors.js';
import type { PaymentType } from '../interfaces/payment.interface.js';

const TYPES: readonly PaymentType[] = ['card', 'credit_card', 'debit_card', 'upi', 'netbanking', 'wallet'];

/** Validates and dedupes; `undefined` (or an empty list) means every method is shown. */
export function resolvePaymentTypes(types: readonly PaymentType[] | undefined): readonly PaymentType[] | undefined {
  if (types === undefined || types.length === 0) return undefined;
  for (const type of types) {
    if (!TYPES.includes(type)) {
      throw new ValidationError(`paymentTypes must only contain: ${TYPES.join(', ')}`);
    }
  }
  return [...new Set(types)];
}

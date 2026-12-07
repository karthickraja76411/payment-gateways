import { ValidationError } from '../../../errors.js';
import type { PaymentType } from '../../../interfaces/payment.interface.js';
import { resolvePaymentTypes } from '../../../utils/payment-types.js';
import type { CCAvenuePaymentDetails } from '../ccavenue.types.js';

const OPTIONS = {
  credit_card: 'OPTCRDC',
  debit_card: 'OPTDBCRD',
  upi: 'OPTUPI',
  netbanking: 'OPTNBK',
  wallet: 'OPTWLT',
} as const;

/**
 * Billing-page integrations: CCAvenue's `payment_option` limits the page to exactly one option
 * (a list makes it answer with its "Oops" page), so only a single type can be offered.
 */
export function paymentOptionField(types: readonly PaymentType[] | undefined): Record<string, string> {
  const resolved = resolvePaymentTypes(types);
  if (!resolved) return {};
  const options = new Set<string>(
    resolved.flatMap((t) => (t === 'card' ? [OPTIONS.credit_card, OPTIONS.debit_card] : [OPTIONS[t]])),
  );
  if (options.size > 1) {
    throw new ValidationError(
      "CCAvenue's billing page can show only one payment option: pass a single paymentTypes entry (credit_card, debit_card, upi, netbanking or wallet; `card` means both credit and debit), or use custom_checkout",
    );
  }
  return { payment_option: [...options][0]! };
}

/** Your-own-page integrations: the chosen instrument must be one of the allowed types. */
export function assertDetailsAllowed(
  types: readonly PaymentType[] | undefined,
  details: CCAvenuePaymentDetails | undefined,
): void {
  const resolved = resolvePaymentTypes(types);
  if (!resolved || !details) return;
  const used = details.type === 'card' ? (details.cardType === 'debit' ? 'debit_card' : 'credit_card') : details.type;
  const allowed = resolved.some(
    (t) => t === used || (t === 'card' && (used === 'credit_card' || used === 'debit_card')),
  );
  if (!allowed) throw new ValidationError(`paymentDetails.type "${used}" is not in paymentTypes`);
}

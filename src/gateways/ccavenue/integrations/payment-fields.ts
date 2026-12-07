import { ValidationError } from '../../../errors.js';
import { assertNonEmptyString } from '../../../utils/validation.js';
import type { CCAvenuePaymentDetails } from '../ccavenue.types.js';

type Fields = Record<string, string>;
type Card = Extract<CCAvenuePaymentDetails, { type: 'card' }>;

/** Messages never echo the values: they may be card data. */
function assertDigits(value: unknown, name: string, min: number, max: number): asserts value is string {
  if (typeof value !== 'string' || !new RegExp(`^\\d{${min},${max}}$`).test(value)) {
    throw new ValidationError(`paymentDetails.${name} must be ${min === max ? min : `${min}-${max}`} digits`);
  }
}

function cardFields(card: Card): Fields {
  assertNonEmptyString(card.cardName, 'paymentDetails.cardName');
  assertDigits(card.cardNumber, 'cardNumber', 12, 19);
  assertDigits(card.expiryMonth, 'expiryMonth', 2, 2);
  if (Number(card.expiryMonth) < 1 || Number(card.expiryMonth) > 12) {
    throw new ValidationError('paymentDetails.expiryMonth must be between 01 and 12');
  }
  assertDigits(card.expiryYear, 'expiryYear', 4, 4);
  assertDigits(card.cvv, 'cvv', 3, 4);
  const fields: Fields = {
    payment_option: card.cardType === 'debit' ? 'OPTDBCRD' : 'OPTCRDC',
    card_name: card.cardName,
    card_number: card.cardNumber,
    expiry_month: card.expiryMonth,
    expiry_year: card.expiryYear,
    cvv_number: card.cvv,
  };
  if (card.issuingBank) fields['issuing_bank'] = card.issuingBank;
  return fields;
}

function optionFields(details: CCAvenuePaymentDetails | undefined): Fields {
  switch (details?.type) {
    case 'card':
      return cardFields(details);
    case 'netbanking':
      assertNonEmptyString(details.bankName, 'paymentDetails.bankName');
      return { payment_option: 'OPTNBK', card_name: details.bankName };
    case 'cashcard':
      assertNonEmptyString(details.cardName, 'paymentDetails.cardName');
      return { payment_option: 'OPTCASHC', card_name: details.cardName };
    case 'mobile':
      assertNonEmptyString(details.cardName, 'paymentDetails.cardName');
      assertDigits(details.mobileNo, 'mobileNo', 7, 15);
      return { payment_option: 'OPTMOBP', card_name: details.cardName, mobile_no: details.mobileNo };
    case 'upi':
      assertNonEmptyString(details.vpa, 'paymentDetails.vpa');
      return { payment_option: 'OPTUPI', card_name: 'UPI', upi_id: details.vpa };
    case 'wallet':
      assertNonEmptyString(details.walletName, 'paymentDetails.walletName');
      return { payment_option: 'OPTWLT', card_name: details.walletName };
    default:
      throw new ValidationError('paymentDetails is required for the custom_checkout and direct integrations');
  }
}

/** Maps the chosen instrument to the payment fields of custom checkout and Direct Connect requests. */
export function paymentFields(details: CCAvenuePaymentDetails | undefined): Fields {
  const fields = optionFields(details);
  if (details?.dataAccept !== 'Y' && details?.dataAccept !== 'N') {
    throw new ValidationError('paymentDetails.dataAccept must be "Y" or "N"');
  }
  // The document derives card_type from payment_option by dropping the OPT prefix.
  return { ...fields, card_type: fields['payment_option']!.replace(/^OPT/, ''), data_accept: details.dataAccept };
}

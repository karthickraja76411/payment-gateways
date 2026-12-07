export const GATEWAYS = {
  RAZORPAY: 'razorpay',
  CCAVENUE: 'ccavenue',
} as const;

export const RAZORPAY_API_BASE_URL = 'https://api.razorpay.com/v1';
export const RAZORPAY_CHECKOUT_JS_URL = 'https://checkout.razorpay.com/v1/checkout.js';
export const RAZORPAY_CUSTOM_JS_URL = 'https://checkout.razorpay.com/v1/razorpay.js';
export const RAZORPAY_HOSTED_CHECKOUT_URL = 'https://api.razorpay.com/v1/checkout/embedded';

export const CCAVENUE_API_BASE_URL = 'https://api.ccavenue.com';
export const CCAVENUE_SANDBOX_API_BASE_URL = 'https://apitest.ccavenue.com';
export const CCAVENUE_CHECKOUT_URL =
  'https://secure.ccavenue.com/transaction/transaction.do?command=initiateTransaction';
export const CCAVENUE_SANDBOX_CHECKOUT_URL =
  'https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction';
export const CCAVENUE_PAYLOAD_URL =
  'https://secure.ccavenue.com/transaction/transaction.do?command=initiatePayloadTransaction';
export const CCAVENUE_SANDBOX_PAYLOAD_URL =
  'https://test.ccavenue.com/transaction/transaction.do?command=initiatePayloadTransaction';

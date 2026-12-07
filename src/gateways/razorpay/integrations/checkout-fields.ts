import type { CreateOrderParams } from '../../../interfaces/payment.interface.js';
import { omitUndefined } from '../../../utils/object.js';
import { assertNonEmptyString } from '../../../utils/validation.js';
import type { ResolvedRazorpayConfig } from '../razorpay.config.js';
import type { RazorpayCheckoutBranding, RazorpayPrefill } from '../razorpay.types.js';

/** Per-order display settings override `config.checkout`. */
export function resolveBranding(params: CreateOrderParams, config: ResolvedRazorpayConfig): RazorpayCheckoutBranding {
  return { ...omitUndefined({ ...config.checkout }), ...omitUndefined({ ...params.razorpayCheckout }) };
}

export function requireName(branding: RazorpayCheckoutBranding): string {
  assertNonEmptyString(branding.name, 'razorpayCheckout.name or config.checkout.name');
  return branding.name;
}

export function optionalUrl(value: string | undefined, name: string): string | undefined {
  if (value !== undefined) assertNonEmptyString(value, name);
  return value;
}

export function requireUrl(value: string | undefined, name: string): string {
  assertNonEmptyString(value, name);
  return value;
}

/** Hosted, embedded and custom checkout need the customer's email and phone number. */
export function requireContact(prefill: RazorpayPrefill | undefined): { email: string; contact: string } {
  assertNonEmptyString(prefill?.email, 'razorpayCheckout.prefill.email');
  assertNonEmptyString(prefill?.contact, 'razorpayCheckout.prefill.contact');
  return { email: prefill.email, contact: prefill.contact };
}

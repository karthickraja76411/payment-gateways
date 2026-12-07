import { ValidationError } from '../../../errors.js';
import type { CCAvenueIntegration } from '../ccavenue.types.js';
import { checkoutFormIntegration } from './checkout-form.js';
import { customCheckoutIntegration } from './custom-checkout.js';
import { directIntegration } from './direct.js';
import { iframeIntegration } from './iframe.js';
import type { CheckoutIntegration } from './integration.js';

const integrations: Record<CCAvenueIntegration, CheckoutIntegration> = {
  checkout_form: checkoutFormIntegration,
  iframe: iframeIntegration,
  custom_checkout: customCheckoutIntegration,
  direct: directIntegration,
};

export function resolveIntegration(kind: string): CheckoutIntegration {
  const integration = Object.hasOwn(integrations, kind) ? integrations[kind as CCAvenueIntegration] : undefined;
  if (!integration) throw new ValidationError(`Unsupported CCAvenue integration: ${String(kind)}`);
  return integration;
}

export type { CheckoutIntegration, IntegrationInput } from './integration.js';

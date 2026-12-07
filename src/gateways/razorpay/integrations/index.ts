import { ValidationError } from '../../../errors.js';
import type { RazorpayIntegration } from '../razorpay.types.js';
import { customIntegration } from './custom.js';
import { embeddedIntegration } from './embedded.js';
import { hostedIntegration } from './hosted.js';
import type { CheckoutIntegration } from './integration.js';
import { standardIntegration } from './standard.js';

const integrations: Record<RazorpayIntegration, CheckoutIntegration> = {
  standard: standardIntegration,
  hosted: hostedIntegration,
  embedded: embeddedIntegration,
  custom: customIntegration,
};

export function resolveIntegration(kind: string): CheckoutIntegration {
  const integration = Object.hasOwn(integrations, kind) ? integrations[kind as RazorpayIntegration] : undefined;
  if (!integration) throw new ValidationError(`Unsupported Razorpay integration: ${String(kind)}`);
  return integration;
}

export type { CheckoutIntegration, IntegrationInput } from './integration.js';

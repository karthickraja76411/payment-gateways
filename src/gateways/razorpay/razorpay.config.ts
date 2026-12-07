import { RAZORPAY_API_BASE_URL } from '../../constants/gateway.constants.js';
import type { HttpTransport } from '../../http/http-client.js';
import { resolveTimeout } from '../../http/timeout.js';
import { assertConfig, assertNonEmptyString } from '../../utils/validation.js';
import type { RazorpayCheckoutBranding, RazorpayConfig, RazorpayIntegration } from './razorpay.types.js';

export interface ResolvedRazorpayConfig {
  keyId: string;
  keySecret: string;
  integration: RazorpayIntegration | undefined;
  checkout: RazorpayCheckoutBranding | undefined;
  baseUrl: string;
  timeout: number;
  retries: number | undefined;
  httpClient: HttpTransport | undefined;
}

export function resolveConfig(config: RazorpayConfig): ResolvedRazorpayConfig {
  assertConfig(config);
  assertNonEmptyString(config.keyId, 'config.keyId');
  assertNonEmptyString(config.keySecret, 'config.keySecret');
  return {
    keyId: config.keyId,
    keySecret: config.keySecret,
    integration: config.integration,
    checkout: config.checkout,
    baseUrl: (config.baseUrl ?? RAZORPAY_API_BASE_URL).replace(/\/+$/, ''),
    timeout: resolveTimeout(config.timeout),
    retries: config.retries,
    httpClient: config.httpClient,
  };
}

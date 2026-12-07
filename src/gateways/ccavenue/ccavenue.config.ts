import {
  CCAVENUE_API_BASE_URL,
  CCAVENUE_CHECKOUT_URL,
  CCAVENUE_PAYLOAD_URL,
  CCAVENUE_SANDBOX_API_BASE_URL,
  CCAVENUE_SANDBOX_CHECKOUT_URL,
  CCAVENUE_SANDBOX_PAYLOAD_URL,
} from '../../constants/gateway.constants.js';
import type { HttpTransport } from '../../http/http-client.js';
import { resolveTimeout } from '../../http/timeout.js';
import { assertConfig, assertNonEmptyString } from '../../utils/validation.js';
import type { CCAvenueConfig, CCAvenueIntegration } from './ccavenue.types.js';

export interface ResolvedCCAvenueConfig {
  merchantId: string;
  accessCode: string;
  workingKey: string;
  redirectUrl: string | undefined;
  cancelUrl: string | undefined;
  language: string;
  integration: CCAvenueIntegration;
  baseUrl: string;
  checkoutUrl: string;
  payloadUrl: string;
  timeout: number;
  retries: number | undefined;
  httpClient: HttpTransport | undefined;
}

export function resolveConfig(config: CCAvenueConfig): ResolvedCCAvenueConfig {
  assertConfig(config);
  assertNonEmptyString(config.merchantId, 'config.merchantId');
  assertNonEmptyString(config.accessCode, 'config.accessCode');
  assertNonEmptyString(config.workingKey, 'config.workingKey');
  const sandbox = config.sandbox === true;
  const defaultBase = sandbox ? CCAVENUE_SANDBOX_API_BASE_URL : CCAVENUE_API_BASE_URL;
  return {
    merchantId: config.merchantId,
    accessCode: config.accessCode,
    workingKey: config.workingKey,
    redirectUrl: config.redirectUrl,
    cancelUrl: config.cancelUrl,
    language: config.language ?? 'EN',
    integration: config.integration ?? 'checkout_form',
    baseUrl: (config.baseUrl ?? defaultBase).replace(/\/+$/, ''),
    checkoutUrl: sandbox ? CCAVENUE_SANDBOX_CHECKOUT_URL : CCAVENUE_CHECKOUT_URL,
    payloadUrl: sandbox ? CCAVENUE_SANDBOX_PAYLOAD_URL : CCAVENUE_PAYLOAD_URL,
    timeout: resolveTimeout(config.timeout),
    retries: config.retries,
    httpClient: config.httpClient,
  };
}

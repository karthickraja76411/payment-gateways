import { clientFor } from '../../../http/http-client.js';
import { HttpError } from '../../../http/http-error.js';
import { isRecord } from '../../../utils/object.js';
import { encryptFields } from '../ccavenue.request.js';
import type { CheckoutIntegration } from './integration.js';
import { paymentFields } from './payment-fields.js';
import { assertDetailsAllowed } from './payment-types.js';

interface BankPayload {
  method: 'GET' | 'POST';
  bankUrl: string;
  fields: Record<string, string>;
}

const SNIPPET_CHARS = 200;

function parsePayload(data: unknown, status: number): BankPayload {
  let payload = data;
  if (payload === undefined || payload === null || (typeof payload === 'string' && payload.trim() === '')) {
    throw new HttpError(
      'CCAvenue: empty payload response (Direct Connect is probably not enabled for this account)',
      status,
      undefined,
    );
  }
  if (typeof payload === 'string') {
    const text = payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new HttpError('CCAvenue: unexpected payload response', status, text.slice(0, SNIPPET_CHARS));
    }
  }
  if (!isRecord(payload) || typeof payload['bankUrl'] !== 'string' || !isRecord(payload['data'])) {
    throw new HttpError('CCAvenue: malformed payload response', status, undefined);
  }
  const method = String(payload['method'] ?? 'POST').toUpperCase();
  if ((method !== 'GET' && method !== 'POST') || !payload['bankUrl'].startsWith('https://')) {
    throw new HttpError('CCAvenue: untrusted payload response', status, undefined);
  }
  const fields = Object.fromEntries(Object.entries(payload['data']).map(([key, value]) => [key, String(value)]));
  return { method, bankUrl: payload['bankUrl'], fields };
}

/**
 * Direct Connect: your server asks CCAvenue for the bank request payload (`initiatePayloadTransaction`);
 * the browser then submits it straight to the bank's authentication page, bypassing CCAvenue.
 * Card data passes through your server, which brings PCI DSS obligations.
 */
export const directIntegration: CheckoutIntegration = {
  kind: 'direct',
  async createCheckout({ fields, params, config }) {
    const request: Record<string, string> = { ...fields, ...paymentFields(params.paymentDetails) };
    assertDetailsAllowed(params.paymentTypes, params.paymentDetails);
    if (params.device) request['device_parameter'] = params.device;

    const form = new URLSearchParams({
      encRequest: encryptFields(request, config.workingKey),
      access_code: config.accessCode,
    });
    const response = await clientFor(config.httpClient).request<unknown>({
      method: 'POST',
      url: config.payloadUrl,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      timeout: config.timeout,
      retries: config.retries,
    });

    const { method, bankUrl, fields: bankFields } = parsePayload(response.data, response.status);
    return { integration: 'direct', method, url: bankUrl, fields: bankFields };
  },
};

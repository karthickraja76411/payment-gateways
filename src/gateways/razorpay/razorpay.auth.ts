import { DEFAULT_RETRIES } from '../../constants/http.constants.js';
import { clientFor } from '../../http/http-client.js';
import type { HttpMethod } from '../../http/http-request.js';
import type { ResolvedRazorpayConfig } from './razorpay.config.js';
import { toGatewayError } from './razorpay.mapper.js';

export interface RazorpayCall {
  method: HttpMethod;
  path: string;
  body?: unknown;
  /** Makes a POST safe to retry, so retries are enabled by default when set. */
  idempotencyKey?: string | undefined;
}

/** Sends a Basic-auth (keyId:keySecret) request to the Razorpay REST API and returns the JSON body. */
export async function razorpayRequest<T>(config: ResolvedRazorpayConfig, call: RazorpayCall): Promise<T> {
  const { keyId, keySecret, baseUrl, timeout, retries, httpClient } = config;
  try {
    const response = await clientFor(httpClient).request<T>({
      method: call.method,
      url: `${baseUrl}${call.path}`,
      headers: call.idempotencyKey ? { 'X-Razorpay-Idempotency-Key': call.idempotencyKey } : undefined,
      body: call.body,
      auth: { username: keyId, password: keySecret },
      timeout,
      retries: retries ?? (call.idempotencyKey ? DEFAULT_RETRIES : undefined),
    });
    return response.data;
  } catch (error) {
    throw toGatewayError(error);
  }
}

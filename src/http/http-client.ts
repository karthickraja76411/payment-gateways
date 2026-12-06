import axios, { isAxiosError, type AxiosRequestConfig } from 'axios';
import { omitUndefined } from '../utils/object.js';
import { HttpError } from './http-error.js';
import type { HttpRequest } from './http-request.js';
import type { HttpResponse } from './http-response.js';
import { resolveRetries, withRetry } from './retry.js';
import { resolveTimeout } from './timeout.js';

/**
 * Performs one HTTP exchange and resolves with the response whatever its status. Network failures and
 * timeouts must reject with `HttpError` (status 0) so they can be retried.
 */
export type HttpTransport = (req: HttpRequest) => Promise<HttpResponse<unknown>>;

const axiosTransport: HttpTransport = async (req) => {
  const config: AxiosRequestConfig = omitUndefined({
    method: req.method,
    url: req.url,
    headers: req.headers,
    params: req.query,
    data: req.body,
    auth: req.auth,
    timeout: req.timeout,
    validateStatus: () => true,
  });

  let res;
  try {
    res = await axios.request<unknown>(config);
  } catch (error) {
    if (isAxiosError(error)) throw new HttpError(error.message, 0, undefined, error.code);
    throw error;
  }

  const headers = Object.fromEntries(Object.entries(res.headers).map(([key, value]) => [key, String(value)]));
  return { status: res.status, headers, data: res.data };
};

function retryAfterMs(headers: Record<string, string>): number | undefined {
  const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === 'retry-after');
  if (!entry) return undefined;
  const value = entry[1].trim();
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

export class HttpClient {
  private readonly transport: HttpTransport;

  constructor(transport: HttpTransport = axiosTransport) {
    this.transport = transport;
  }

  async request<T = unknown>(req: HttpRequest): Promise<HttpResponse<T>> {
    const retries = resolveRetries(req.retries, req.method);
    const timeout = resolveTimeout(req.timeout);
    return withRetry(() => this.send<T>({ ...req, timeout }), retries);
  }

  private async send<T>(req: HttpRequest): Promise<HttpResponse<T>> {
    const res = await this.transport(req);
    if (res.status < 200 || res.status >= 300) {
      throw new HttpError(
        `Request failed with status ${res.status}`,
        res.status,
        res.data,
        undefined,
        retryAfterMs(res.headers),
      );
    }
    return res as HttpResponse<T>;
  }
}

const defaultClient = new HttpClient();

/** Uses the caller's transport when given, otherwise the shared axios-backed client. */
export function clientFor(transport: HttpTransport | undefined): HttpClient {
  return transport ? new HttpClient(transport) : defaultClient;
}

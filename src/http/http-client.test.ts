import { describe, expect, it, vi } from 'vitest';
import { HttpClient } from './http-client.js';
import { HttpError } from './http-error.js';
import type { HttpRequest } from './http-request.js';
import type { HttpResponse } from './http-response.js';
import { retryDelay } from './retry.js';

const ok = (data: unknown = {}): HttpResponse<unknown> => ({ status: 200, headers: {}, data });

describe('HttpClient', () => {
  it('retries GET on retryable statuses and then succeeds', async () => {
    const transport = vi
      .fn<(req: HttpRequest) => Promise<HttpResponse<unknown>>>()
      .mockResolvedValueOnce({ status: 429, headers: { 'Retry-After': '0' }, data: null })
      .mockResolvedValueOnce(ok({ done: true }));
    const res = await new HttpClient(transport).request({ method: 'GET', url: 'https://x.test' });
    expect(res.data).toEqual({ done: true });
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it('does not retry client errors', async () => {
    const transport = vi.fn(async () => ({ status: 404, headers: {}, data: 'nope' }));
    await expect(new HttpClient(transport).request({ method: 'GET', url: 'https://x.test' })).rejects.toMatchObject({
      status: 404,
    });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('does not retry POST unless asked to', async () => {
    const transport = vi.fn(async () => ({ status: 500, headers: {}, data: null }));
    await expect(new HttpClient(transport).request({ method: 'POST', url: 'https://x.test' })).rejects.toBeInstanceOf(
      HttpError,
    );
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('retries network failures reported as status 0', async () => {
    const transport = vi
      .fn<(req: HttpRequest) => Promise<HttpResponse<unknown>>>()
      .mockRejectedValueOnce(new HttpError('reset', 0, undefined, 'ECONNRESET', 0))
      .mockResolvedValueOnce(ok());
    await new HttpClient(transport).request({ method: 'GET', url: 'https://x.test' });
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it('gives up after the configured number of retries', async () => {
    const transport = vi.fn(async () => ({ status: 503, headers: { 'retry-after': '0' }, data: null }));
    await expect(
      new HttpClient(transport).request({ method: 'GET', url: 'https://x.test', retries: 1 }),
    ).rejects.toMatchObject({ status: 503 });
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it('rejects an invalid timeout or retries value', async () => {
    const client = new HttpClient(async () => ok());
    await expect(client.request({ method: 'GET', url: 'https://x.test', timeout: 0 })).rejects.toThrow(/timeout/);
    await expect(client.request({ method: 'GET', url: 'https://x.test', retries: -1 })).rejects.toThrow(/retries/);
  });
});

describe('retryDelay', () => {
  it('honors Retry-After, capped', () => {
    expect(retryDelay(new HttpError('x', 429, undefined, undefined, 2000), 0)).toBe(2000);
    expect(retryDelay(new HttpError('x', 429, undefined, undefined, 10 * 60_000), 0)).toBe(10_000);
  });

  it('applies jitter within the backoff window', () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const ceiling = 300 * 2 ** attempt;
      const delay = retryDelay(new HttpError('x', 503), attempt);
      expect(delay).toBeGreaterThanOrEqual(ceiling / 2);
      expect(delay).toBeLessThanOrEqual(ceiling);
    }
  });
});

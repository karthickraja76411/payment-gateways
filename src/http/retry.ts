import {
  DEFAULT_RETRIES,
  MAX_RETRY_DELAY_MS,
  RETRYABLE_STATUS_CODES,
  RETRY_BASE_DELAY_MS,
} from '../constants/http.constants.js';
import { ValidationError } from '../errors.js';
import { HttpError } from './http-error.js';
import type { HttpMethod } from './http-request.js';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function resolveRetries(retries: number | undefined, method: HttpMethod): number {
  if (retries === undefined) return method === 'GET' ? DEFAULT_RETRIES : 0;
  if (!Number.isInteger(retries) || retries < 0) {
    throw new ValidationError('retries must be a non-negative integer');
  }
  return retries;
}

/** Honors `Retry-After`; otherwise exponential backoff with jitter (half fixed, half random). */
export function retryDelay(error: HttpError, attempt: number): number {
  if (error.retryAfterMs !== undefined) return Math.min(error.retryAfterMs, MAX_RETRY_DELAY_MS);
  const ceiling = Math.min(RETRY_BASE_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS);
  return ceiling / 2 + Math.random() * (ceiling / 2);
}

export function isRetryableError(error: unknown): error is HttpError {
  return error instanceof HttpError && (error.status === 0 || RETRYABLE_STATUS_CODES.has(error.status));
}

export async function withRetry<T>(fn: () => Promise<T>, retries: number): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= retries || !isRetryableError(error)) throw error;
      await sleep(retryDelay(error, attempt));
    }
  }
}

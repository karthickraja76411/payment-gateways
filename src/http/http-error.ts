import { PaymentGatewayError } from '../errors.js';

export class HttpError extends PaymentGatewayError {
  /** HTTP status, or 0 when no response was received (network failure, timeout). */
  readonly status: number;
  readonly data: unknown;
  readonly code: string | undefined;
  /** Delay requested by the server via `Retry-After`, in milliseconds. */
  readonly retryAfterMs: number | undefined;

  constructor(message: string, status: number, data?: unknown, code?: string, retryAfterMs?: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.data = data;
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

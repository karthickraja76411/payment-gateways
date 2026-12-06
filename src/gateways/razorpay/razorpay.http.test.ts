import { describe, expect, it, vi } from 'vitest';
import { gateway } from '../../core/payment-gateway.js';
import { ValidationError } from '../../errors.js';
import { HttpError } from '../../http/http-error.js';
import type { HttpRequest } from '../../http/http-request.js';
import type { HttpResponse } from '../../http/http-response.js';

const gateway_type = 'razorpay' as const;

const order = {
  id: 'order_1',
  entity: 'order',
  amount: 49999,
  amount_paid: 0,
  amount_due: 49999,
  currency: 'INR',
  receipt: 'r1',
  status: 'created',
  attempts: 0,
  notes: [],
  created_at: 1700000000,
};
const refund = {
  id: 'rfnd_1',
  entity: 'refund',
  amount: 100,
  currency: 'INR',
  payment_id: 'pay_1',
  receipt: null,
  status: 'processed',
  notes: [],
  created_at: 1700000000,
};

function transport(...responses: Array<Partial<HttpResponse<unknown>>>) {
  const queue = [...responses];
  return vi.fn(async (_req: HttpRequest): Promise<HttpResponse<unknown>> => {
    const next = queue.shift() ?? responses.at(-1) ?? {};
    return { status: 200, headers: {}, data: {}, ...next };
  });
}

const baseConfig = { keyId: 'rzp_test_key', keySecret: 'secret' };

describe('Razorpay over an injected transport', () => {
  it('creates an order with basic auth and the request body', async () => {
    const httpClient = transport({ data: order });
    const result = await gateway.createOrder({
      gateway_type,
      amount: 49999,
      currency: 'INR',
      receipt: 'r1',
      config: { ...baseConfig, httpClient },
    });

    expect(result).toMatchObject({ id: 'order_1', status: 'created', amountDue: 49999 });
    const req = httpClient.mock.calls[0]![0];
    expect(req).toMatchObject({
      method: 'POST',
      url: 'https://api.razorpay.com/v1/orders',
      body: { amount: 49999, currency: 'INR', receipt: 'r1' },
      auth: { username: 'rzp_test_key', password: 'secret' },
    });
  });

  it('rejects non-integer amounts before calling the gateway', async () => {
    const httpClient = transport({ data: order });
    await expect(
      gateway.createOrder({ gateway_type, amount: 499.99, currency: 'INR', config: { ...baseConfig, httpClient } }),
    ).rejects.toThrow(ValidationError);
    expect(httpClient).not.toHaveBeenCalled();
  });

  it('sends the idempotency key and retries the POST with it', async () => {
    const httpClient = transport({ status: 503, headers: { 'retry-after': '0' } }, { data: order });
    const result = await gateway.createOrder({
      gateway_type,
      amount: 100,
      currency: 'INR',
      idempotencyKey: 'key-1',
      config: { ...baseConfig, httpClient },
    });

    expect(result.id).toBe('order_1');
    expect(httpClient).toHaveBeenCalledTimes(2);
    expect(httpClient.mock.calls[1]![0].headers).toEqual({ 'X-Razorpay-Idempotency-Key': 'key-1' });
  });

  it('does not retry a POST without an idempotency key', async () => {
    const httpClient = transport({ status: 503 });
    await expect(
      gateway.createOrder({ gateway_type, amount: 100, currency: 'INR', config: { ...baseConfig, httpClient } }),
    ).rejects.toBeInstanceOf(HttpError);
    expect(httpClient).toHaveBeenCalledTimes(1);
  });

  it('surfaces the Razorpay error description and code', async () => {
    const httpClient = transport({
      status: 400,
      data: { error: { code: 'BAD_REQUEST_ERROR', description: 'Order amount less than minimum' } },
    });
    const error = await gateway
      .createOrder({ gateway_type, amount: 1, currency: 'INR', config: { ...baseConfig, httpClient } })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({
      message: 'Razorpay: Order amount less than minimum',
      status: 400,
      code: 'BAD_REQUEST_ERROR',
    });
  });

  it('captures a payment', async () => {
    const httpClient = transport({
      data: {
        id: 'pay_1',
        entity: 'payment',
        amount: 100,
        currency: 'INR',
        status: 'captured',
        order_id: 'order_1',
        method: 'upi',
        amount_refunded: 0,
        captured: true,
        description: null,
        email: null,
        contact: null,
        error_code: null,
        error_description: null,
        notes: [],
        created_at: 1700000000,
      },
    });
    const payment = await gateway.capturePayment({
      gateway_type,
      paymentId: 'pay_1',
      config: { ...baseConfig, httpClient },
    });
    expect(payment).toMatchObject({ id: 'pay_1', captured: true, method: 'upi' });
    expect(httpClient.mock.calls[1]![0]).toMatchObject({
      url: 'https://api.razorpay.com/v1/payments/pay_1/capture',
      body: { amount: 100, currency: 'INR' },
    });
  });

  it('refunds fully when no amount is given and fetches a refund', async () => {
    const httpClient = transport({ data: refund });
    const refunded = await gateway.refundPayment({
      gateway_type,
      paymentId: 'pay_1',
      config: { ...baseConfig, httpClient },
    });
    expect(refunded).toMatchObject({ id: 'rfnd_1', status: 'processed' });
    expect(httpClient.mock.calls[0]![0].body).toEqual({});

    const fetched = await gateway.fetchRefund({
      gateway_type,
      refundId: 'rfnd_1',
      config: { ...baseConfig, httpClient },
    });
    expect(fetched.paymentId).toBe('pay_1');
    expect(httpClient.mock.calls[1]![0]).toMatchObject({
      method: 'GET',
      url: 'https://api.razorpay.com/v1/refunds/rfnd_1',
    });
  });

  it('retries GET requests by default', async () => {
    const httpClient = transport({ status: 502, headers: { 'Retry-After': '0' } }, { data: order });
    const result = await gateway.fetchOrder({
      gateway_type,
      orderId: 'order_1',
      config: { ...baseConfig, httpClient },
    });
    expect(result.id).toBe('order_1');
    expect(httpClient).toHaveBeenCalledTimes(2);
  });
});

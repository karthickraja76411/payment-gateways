import { describe, expect, it, vi } from 'vitest';
import { gateway } from '../../core/payment-gateway.js';
import { ValidationError } from '../../errors.js';
import { HttpError } from '../../http/http-error.js';
import type { HttpRequest } from '../../http/http-request.js';
import type { HttpResponse } from '../../http/http-response.js';
import { decryptPayload, encryptPayload } from './ccavenue.crypto.js';

const gateway_type = 'ccavenue' as const;
const workingKey = '0123456789abcdef0123456789abcdef';

const statusResult = {
  status: 0,
  order_no: 'ord_1',
  reference_no: '1001',
  order_status: 'Successful',
  order_amt: '10.00',
  order_currncy: 'INR',
  order_date_time: '2024-01-15 10:30:00',
  order_bill_email: 'a@b.co',
};

const envelope = (body: unknown, status = 0): HttpResponse<unknown> => ({
  status: 200,
  headers: {},
  data: `status=${status}&enc_response=${encryptPayload(JSON.stringify(body), workingKey)}`,
});

function transport(...responses: Array<HttpResponse<unknown>>) {
  const queue = [...responses];
  return vi.fn(async (_req: HttpRequest): Promise<HttpResponse<unknown>> => queue.shift() ?? responses.at(-1)!);
}

const sent = (req: HttpRequest): { command: string; payload: Record<string, unknown> } => {
  const form = new URLSearchParams(String(req.body));
  return {
    command: form.get('command') ?? '',
    payload: JSON.parse(decryptPayload(form.get('enc_request') ?? '', workingKey)) as Record<string, unknown>,
  };
};

const cfg = (httpClient: ReturnType<typeof transport>) => ({
  merchantId: '1',
  accessCode: 'AV',
  workingKey,
  sandbox: true,
  httpClient,
});

describe('CCAvenue over an injected transport', () => {
  it('fetches an order by number', async () => {
    const httpClient = transport(envelope({ Order_Status_Result: statusResult }));
    const order = await gateway.fetchOrder({ gateway_type, orderId: 'ord_1', config: cfg(httpClient) });

    expect(order).toMatchObject({ id: 'ord_1', status: 'paid', amount: 10, amountDue: 0 });
    expect(order.createdAt.toISOString()).toBe('2024-01-15T05:00:00.000Z');
    const req = httpClient.mock.calls[0]![0];
    expect(req.url).toBe('https://apitest.ccavenue.com/apis/servlet/DoWebTrans');
    expect(sent(req)).toEqual({ command: 'orderStatusTracker', payload: { order_no: 'ord_1' } });
  });

  it('retries read-only lookups', async () => {
    const httpClient = transport(
      { status: 503, headers: { 'retry-after': '0' }, data: '' },
      envelope({ Order_Status_Result: statusResult }),
    );
    const payment = await gateway.fetchPayment({ gateway_type, paymentId: '1001', config: cfg(httpClient) });
    expect(payment).toMatchObject({ id: '1001', captured: true, email: 'a@b.co' });
    expect(httpClient).toHaveBeenCalledTimes(2);
  });

  it('turns an API-level failure into an HttpError', async () => {
    const httpClient = transport(
      envelope({ Order_Status_Result: { status: 1, error_code: '51006', error_desc: 'Order not found' } }),
    );
    await expect(gateway.fetchOrder({ gateway_type, orderId: 'x', config: cfg(httpClient) })).rejects.toMatchObject({
      message: 'CCAvenue: Order not found',
      code: '51006',
    });
  });

  it('includes the status and a body snippet for a non-form error response', async () => {
    const httpClient = transport({ status: 200, headers: {}, data: '<html>Forbidden</html>' });
    const error = await gateway
      .fetchOrder({ gateway_type, orderId: 'x', config: cfg(httpClient) })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as Error).message).toContain('HTTP 200');
    expect((error as Error).message).toContain('Forbidden');
  });

  it('rejects an order response without an id', async () => {
    const httpClient = transport(envelope({ Order_Status_Result: { status: 0, order_status: 'Successful' } }));
    await expect(gateway.fetchOrder({ gateway_type, orderId: 'x', config: cfg(httpClient) })).rejects.toThrow(
      /missing order_no/,
    );
  });

  it('looks up the amount, confirms the order with two decimals, then refreshes it', async () => {
    const httpClient = transport(
      envelope({ Order_Status_Result: statusResult }),
      envelope({ Order_Result: { success_count: 1, failed_count: 0 } }),
      envelope({ Order_Status_Result: statusResult }),
    );
    const payment = await gateway.capturePayment({
      gateway_type,
      paymentId: '1001',
      config: cfg(httpClient),
    });
    expect(payment.captured).toBe(true);
    expect(sent(httpClient.mock.calls[1]![0])).toEqual({
      command: 'confirmOrder',
      payload: { order_List: [{ reference_no: '1001', amount: '10.00' }] },
    });
  });

  it('reports a failed confirmation with the gateway result attached', async () => {
    const httpClient = transport(
      envelope({ Order_Status_Result: statusResult }),
      envelope({ Order_Result: { success_count: 0, failed_count: 1, failed_List: [{ reason: 'Invalid amount' }] } }),
    );
    const error = await gateway
      .capturePayment({ gateway_type, paymentId: '1001', config: cfg(httpClient) })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect(JSON.stringify((error as HttpError).data)).toContain('Invalid amount');
  });

  it('refunds the full amount of a captured payment', async () => {
    const httpClient = transport(
      envelope({ Order_Status_Result: statusResult }),
      envelope({ Refund_Order_Result: { refund_status: 0 } }),
    );
    const refund = await gateway.refundPayment({
      gateway_type,
      paymentId: '1001',
      receipt: 'ref_1',
      config: cfg(httpClient),
    });
    expect(refund).toMatchObject({ id: 'ref_1', amount: 10, currency: 'INR', status: 'processed' });
    expect(sent(httpClient.mock.calls[1]![0])).toEqual({
      command: 'refundOrder',
      payload: { reference_no: '1001', refund_amount: '10.00', refund_ref_no: 'ref_1' },
    });
  });

  it('refuses a full refund when the payment is not captured', async () => {
    const httpClient = transport(envelope({ Order_Status_Result: { ...statusResult, order_status: 'Refunded' } }));
    await expect(gateway.refundPayment({ gateway_type, paymentId: '1001', config: cfg(httpClient) })).rejects.toThrow(
      ValidationError,
    );
    expect(httpClient).toHaveBeenCalledTimes(1);
  });

  it('returns false for empty verify inputs', () => {
    const httpClient = transport();
    expect(
      gateway.verifyPayment({ gateway_type, orderId: '', paymentId: 'p', signature: 's', config: cfg(httpClient) }),
    ).toBe(false);
  });
});

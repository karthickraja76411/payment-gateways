import { describe, expect, it, vi } from 'vitest';
import { gateway } from '../../core/payment-gateway.js';
import { UnsupportedOperationError, ValidationError } from '../../errors.js';
import { HttpError } from '../../http/http-error.js';
import type { HttpRequest } from '../../http/http-request.js';
import type { HttpResponse } from '../../http/http-response.js';
import type { EncryptedCheckout } from '../../interfaces/response.interface.js';
import { decryptPayload, encryptPayload } from './ccavenue.crypto.js';

const config = {
  merchantId: '12345',
  accessCode: 'AVXX',
  workingKey: '0123456789abcdef0123456789abcdef',
  redirectUrl: 'https://example.com/return',
  sandbox: true,
};
const gateway_type = 'ccavenue' as const;

const encResponse = (fields: Record<string, string>, key = config.workingKey): string =>
  encryptPayload(new URLSearchParams(fields).toString(), key);

const success = { order_id: 'ord_1', tracking_id: '1001', order_status: 'Success', amount: '499.99', currency: 'INR' };

describe('CCAvenue crypto', () => {
  it('round-trips a payload', () => {
    expect(decryptPayload(encryptPayload('a=1&b=2', config.workingKey), config.workingKey)).toBe('a=1&b=2');
  });
});

describe('CCAvenueGateway', () => {
  it('builds an encrypted checkout request', async () => {
    const order = await gateway.createOrder({
      gateway_type,
      amount: 499.99,
      currency: 'INR',
      receipt: 'ord_1',
      notes: { cart: 'c1' },
      config,
    });
    const checkout = order.checkout as EncryptedCheckout;
    expect(order.raw).toEqual(checkout);
    expect(order.id).toBe('ord_1');
    expect(checkout.url).toContain('test.ccavenue.com');
    const fields = new URLSearchParams(decryptPayload(checkout.encRequest, config.workingKey));
    expect(fields.get('amount')).toBe('499.99');
    expect(fields.get('merchant_id')).toBe('12345');
    expect(fields.get('redirect_url')).toBe(config.redirectUrl);
    expect(fields.get('merchant_param1')).toBe('c1');
  });

  it('defaults to the checkout form integration', async () => {
    const { checkout } = await gateway.createOrder({ gateway_type, amount: 10, currency: 'INR', config });
    expect(checkout).toMatchObject({ integration: 'checkout_form', method: 'POST' });
    expect(checkout).toMatchObject({
      url: 'https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction',
    });
  });

  describe('iframe integration', () => {
    it('builds a GET url carrying the encrypted request', async () => {
      const { checkout } = await gateway.createOrder({
        gateway_type,
        amount: 10,
        currency: 'INR',
        receipt: 'ord_2',
        integration: 'iframe',
        config,
      });
      expect(checkout).toMatchObject({ integration: 'iframe', method: 'GET' });
      const url = new URL((checkout as EncryptedCheckout).url);
      expect(url.origin + url.pathname).toBe('https://test.ccavenue.com/transaction/transaction.do');
      expect(url.searchParams.get('command')).toBe('initiateTransaction');
      expect(url.searchParams.get('access_code')).toBe(config.accessCode);
      expect(url.searchParams.get('Merchant_Id')).toBe(config.merchantId);
      const fields = new URLSearchParams(decryptPayload(url.searchParams.get('encRequest')!, config.workingKey));
      expect(fields.get('order_id')).toBe('ord_2');
      expect(fields.get('integration_type')).toBe('iframe_normal');
    });

    it('can be set as the config default', async () => {
      const { checkout } = await gateway.createOrder({
        gateway_type,
        amount: 10,
        currency: 'INR',
        config: { ...config, integration: 'iframe' },
      });
      expect(checkout?.integration).toBe('iframe');
    });
  });

  describe('custom checkout integration', () => {
    const base = { gateway_type, amount: 10, currency: 'INR', integration: 'custom_checkout' as const, config };
    const decrypted = (checkout: unknown) =>
      new URLSearchParams(decryptPayload((checkout as EncryptedCheckout).encRequest, config.workingKey));
    const card = {
      type: 'card',
      dataAccept: 'N',
      cardName: 'Visa',
      cardNumber: '4111111111111111',
      expiryMonth: '12',
      expiryYear: '2030',
      cvv: '123',
    } as const;

    it('encrypts card details and posts to the billing page endpoint', async () => {
      const { checkout } = await gateway.createOrder({ ...base, paymentDetails: card });
      expect(checkout).toMatchObject({ integration: 'custom_checkout', method: 'POST' });
      expect(checkout).toMatchObject({
        url: 'https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction',
      });
      const fields = decrypted(checkout);
      expect(fields.get('payment_option')).toBe('OPTCRDC');
      expect(fields.get('card_type')).toBe('CRDC');
      expect(fields.get('data_accept')).toBe('N');
      expect(fields.get('card_number')).toBe('4111111111111111');
      expect(fields.get('merchant_id')).toBe('12345');
      expect(JSON.stringify(checkout)).not.toContain('4111111111111111');
    });

    it('maps the other payment options', async () => {
      const fields = async (paymentDetails: Parameters<typeof gateway.createOrder>[0]['paymentDetails']) =>
        decrypted((await gateway.createOrder({ ...base, paymentDetails })).checkout);
      const debit = await fields({ ...card, cardType: 'debit' });
      expect([debit.get('payment_option'), debit.get('card_type')]).toEqual(['OPTDBCRD', 'DBCRD']);
      const bank = await fields({ type: 'netbanking', dataAccept: 'Y', bankName: 'AvenuesTest' });
      expect([bank.get('payment_option'), bank.get('card_name'), bank.get('data_accept')]).toEqual([
        'OPTNBK',
        'AvenuesTest',
        'Y',
      ]);
      const cash = await fields({ type: 'cashcard', dataAccept: 'N', cardName: 'ITZ' });
      expect(cash.get('payment_option')).toBe('OPTCASHC');
      const mobile = await fields({ type: 'mobile', dataAccept: 'N', cardName: 'Airtel', mobileNo: '9876543210' });
      expect([mobile.get('payment_option'), mobile.get('mobile_no')]).toEqual(['OPTMOBP', '9876543210']);
      const upi = await fields({ type: 'upi', dataAccept: 'N', vpa: 'a@upi' });
      expect([upi.get('payment_option'), upi.get('upi_id')]).toEqual(['OPTUPI', 'a@upi']);
    });

    it('requires valid payment details', async () => {
      await expect(gateway.createOrder(base)).rejects.toThrow(ValidationError);
      await expect(gateway.createOrder({ ...base, paymentDetails: { ...card, cardNumber: '41x1' } })).rejects.toThrow(
        /cardNumber/,
      );
      await expect(
        gateway.createOrder({ ...base, paymentDetails: { ...card, dataAccept: 'maybe' as never } }),
      ).rejects.toThrow(/dataAccept/);
    });
  });

  describe('direct connect integration', () => {
    const payload = { method: 'POST', bankUrl: 'https://bank.example.com/3ds', data: { PaReq: 'abc', MD: 7 } };
    const details = { type: 'netbanking', dataAccept: 'Y', bankName: 'AvenuesTest' } as const;

    function connect(data: unknown) {
      const httpClient = vi.fn(async (_req: HttpRequest): Promise<HttpResponse<unknown>> => ({
        status: 200,
        headers: {},
        data,
      }));
      return { httpClient, config: { ...config, httpClient } };
    }

    it('fetches the bank payload server-to-server', async () => {
      const { httpClient, config: withClient } = connect(payload);
      const order = await gateway.createOrder({
        gateway_type,
        amount: 10,
        currency: 'INR',
        integration: 'direct',
        paymentDetails: details,
        device: 'PC',
        config: withClient,
      });
      expect(order.checkout).toEqual({
        integration: 'direct',
        method: 'POST',
        url: 'https://bank.example.com/3ds',
        fields: { PaReq: 'abc', MD: '7' },
      });
      const req = httpClient.mock.calls[0]![0];
      expect(req.url).toBe('https://test.ccavenue.com/transaction/transaction.do?command=initiatePayloadTransaction');
      const form = new URLSearchParams(String(req.body));
      expect(form.get('access_code')).toBe(config.accessCode);
      const fields = new URLSearchParams(decryptPayload(form.get('encRequest')!, config.workingKey));
      expect(fields.get('payment_option')).toBe('OPTNBK');
      expect(fields.get('card_type')).toBe('NBK');
      expect(fields.get('device_parameter')).toBe('PC');
    });

    it('explains an empty payload response', async () => {
      await expect(
        gateway.createOrder({
          gateway_type,
          amount: 10,
          currency: 'INR',
          integration: 'direct',
          paymentDetails: details,
          config: connect('').config,
        }),
      ).rejects.toThrow(/not enabled/);
    });

    it('accepts a JSON string body', async () => {
      const order = await gateway.createOrder({
        gateway_type,
        amount: 10,
        currency: 'INR',
        integration: 'direct',
        paymentDetails: details,
        config: connect(JSON.stringify(payload)).config,
      });
      expect(order.checkout).toMatchObject({ url: payload.bankUrl });
    });

    it('rejects malformed or non-https payloads', async () => {
      for (const data of ['<html>', { ...payload, bankUrl: 'http://bank.example.com' }, { method: 'POST' }]) {
        await expect(
          gateway.createOrder({
            gateway_type,
            amount: 10,
            currency: 'INR',
            integration: 'direct',
            paymentDetails: details,
            config: connect(data).config,
          }),
        ).rejects.toThrow(HttpError);
      }
    });
  });

  it('rejects a note containing "+"', async () => {
    await expect(
      gateway.createOrder({ gateway_type, amount: 10, currency: 'INR', notes: { mobile_prefix: '+91' }, config }),
    ).rejects.toThrow(/mobile_prefix/);
  });

  it('rejects an invalid receipt', async () => {
    await expect(
      gateway.createOrder({ gateway_type, amount: 10, currency: 'INR', receipt: 'bad id!', config }),
    ).rejects.toThrow(ValidationError);
    await expect(
      gateway.createOrder({ gateway_type, amount: 10, currency: 'INR', receipt: 'a'.repeat(31), config }),
    ).rejects.toThrow(ValidationError);
  });

  describe('paymentTypes', () => {
    const base = { gateway_type, amount: 10, currency: 'INR', receipt: 'ord_pt', config } as const;
    const request = (checkout: unknown) =>
      new URLSearchParams(decryptPayload((checkout as EncryptedCheckout).encRequest, config.workingKey));

    it('shows every option when none or an empty list is given', async () => {
      expect(request((await gateway.createOrder(base)).checkout).has('payment_option')).toBe(false);
      expect(request((await gateway.createOrder({ ...base, paymentTypes: [] })).checkout).has('payment_option')).toBe(
        false,
      );
    });

    it.each([
      ['credit_card', 'OPTCRDC'],
      ['debit_card', 'OPTDBCRD'],
      ['upi', 'OPTUPI'],
      ['netbanking', 'OPTNBK'],
      ['wallet', 'OPTWLT'],
    ] as const)('limits the billing page to %s', async (type, option) => {
      const order = await gateway.createOrder({ ...base, paymentTypes: [type, type] });
      expect(request(order.checkout).get('payment_option')).toBe(option);
    });

    it('limits the iframe page too', async () => {
      const { checkout } = await gateway.createOrder({ ...base, integration: 'iframe', paymentTypes: ['upi'] });
      const url = new URL((checkout as EncryptedCheckout).url);
      const fields = new URLSearchParams(decryptPayload(url.searchParams.get('encRequest')!, config.workingKey));
      expect(fields.get('payment_option')).toBe('OPTUPI');
      expect(fields.get('integration_type')).toBe('iframe_normal');
    });

    it('rejects several options on the billing page, since CCAvenue shows only one', async () => {
      await expect(gateway.createOrder({ ...base, paymentTypes: ['upi', 'wallet'] })).rejects.toThrow(/only one/);
      await expect(gateway.createOrder({ ...base, paymentTypes: ['card'] })).rejects.toThrow(/only one/);
      await expect(gateway.createOrder({ ...base, paymentTypes: ['bitcoin' as never] })).rejects.toThrow(
        ValidationError,
      );
    });

    it('checks the chosen instrument on custom_checkout', async () => {
      const custom = (paymentTypes: Parameters<typeof gateway.createOrder>[0]['paymentTypes']) =>
        gateway.createOrder({
          ...base,
          integration: 'custom_checkout',
          paymentTypes,
          paymentDetails: { type: 'upi', dataAccept: 'N', vpa: 'a@upi' },
        });
      await expect(custom(['upi', 'wallet'])).resolves.toBeDefined();
      await expect(custom(['netbanking', 'debit_card'])).rejects.toThrow(/"upi" is not in paymentTypes/);
      await expect(
        gateway.createOrder({
          ...base,
          integration: 'custom_checkout',
          paymentTypes: ['debit_card'],
          paymentDetails: {
            type: 'card',
            dataAccept: 'N',
            cardName: 'Visa',
            cardNumber: '4111111111111111',
            expiryMonth: '12',
            expiryYear: '2030',
            cvv: '123',
          },
        }),
      ).rejects.toThrow(/"credit_card" is not in paymentTypes/);
    });
  });

  it('rejects an unknown integration', async () => {
    await expect(
      gateway.createOrder({ gateway_type, amount: 10, currency: 'INR', integration: 'bogus' as never, config }),
    ).rejects.toThrow(ValidationError);
  });

  it('requires a redirect url', async () => {
    const { redirectUrl: _omit, ...rest } = config;
    await expect(gateway.createOrder({ gateway_type, amount: 10, currency: 'INR', config: rest })).rejects.toThrow(
      ValidationError,
    );
  });

  it('verifies a callback', () => {
    const signature = encResponse(success);
    expect(gateway.verifyPayment({ gateway_type, orderId: 'ord_1', paymentId: '1001', signature, config })).toBe(true);
    expect(gateway.verifyPayment({ gateway_type, orderId: 'ord_1', paymentId: '9999', signature, config })).toBe(false);
    expect(gateway.verifyPayment({ gateway_type, orderId: 'ord_1', paymentId: '1001', signature: 'zz', config })).toBe(
      false,
    );
    const wrongKey = encResponse(success, 'another-working-key');
    expect(
      gateway.verifyPayment({ gateway_type, orderId: 'ord_1', paymentId: '1001', signature: wrongKey, config }),
    ).toBe(false);
    const failed = encResponse({ ...success, order_status: 'Failure' });
    expect(
      gateway.verifyPayment({ gateway_type, orderId: 'ord_1', paymentId: '1001', signature: failed, config }),
    ).toBe(false);
  });

  it('validates amount and currency when given', () => {
    const signature = encResponse(success);
    const base = { gateway_type, orderId: 'ord_1', paymentId: '1001', signature, config };
    expect(gateway.verifyPayment({ ...base, amount: 499.99, currency: 'INR' })).toBe(true);
    expect(gateway.verifyPayment({ ...base, amount: 1 })).toBe(false);
    expect(gateway.verifyPayment({ ...base, currency: 'USD' })).toBe(false);
  });

  it('requires credentials', () => {
    expect(() =>
      gateway.verifyPayment({
        gateway_type,
        orderId: 'o',
        paymentId: 'p',
        signature: 's',
        config: { merchantId: '', accessCode: '', workingKey: '' },
      }),
    ).toThrow(ValidationError);
  });

  it('cannot fetch a refund by id', async () => {
    await expect(gateway.fetchRefund({ gateway_type, refundId: 'r1', config })).rejects.toThrow(
      UnsupportedOperationError,
    );
  });
});

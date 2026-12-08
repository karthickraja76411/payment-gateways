import { describe, expect, it, vi } from 'vitest';
import { gateway } from '../../core/payment-gateway.js';
import { ValidationError } from '../../errors.js';
import type { HttpRequest } from '../../http/http-request.js';
import type { HttpResponse } from '../../http/http-response.js';
import type { RazorpayCreateOrderParams as CreateOrderParams } from './razorpay.types.js';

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

function setup() {
  const httpClient = vi.fn(async (_req: HttpRequest): Promise<HttpResponse<unknown>> => ({
    status: 200,
    headers: {},
    data: order,
  }));
  const config = { keyId: 'rzp_test_key', keySecret: 'secret', httpClient };
  return { httpClient, config };
}

const base = { gateway_type, amount: 49999, currency: 'INR' } as const;
const prefill = { name: 'Gaurav', email: 'g@example.com', contact: '+919876543210' };
const callbackUrl = 'https://example.com/return';

function create(params: Partial<CreateOrderParams>, config: Record<string, unknown> = {}) {
  const { httpClient, config: cfg } = setup();
  const result = gateway.createOrder({ ...base, ...params, config: { ...cfg, ...config } });
  return { result, httpClient };
}

describe('Razorpay integrations', () => {
  it('returns no checkout when no integration is chosen', async () => {
    const { result } = create({});
    expect((await result).checkout).toBeUndefined();
  });

  it('builds standard checkout options', async () => {
    const { result } = create({
      integration: 'standard',
      callbackUrl,
      cancelUrl: 'https://example.com/cancel',
      notes: { cart: 'c1' },
      razorpayCheckout: { name: 'Acme', description: 'Plan', themeColor: '#3399cc', prefill },
    });
    expect((await result).checkout).toEqual({
      integration: 'standard',
      scriptUrl: 'https://checkout.razorpay.com/v1/checkout.js',
      options: {
        key: 'rzp_test_key',
        amount: 49999,
        currency: 'INR',
        order_id: 'order_1',
        name: 'Acme',
        description: 'Plan',
        prefill,
        notes: { cart: 'c1' },
        theme: { color: '#3399cc' },
        callback_url: callbackUrl,
        redirect: true,
        cancel_url: 'https://example.com/cancel',
      },
    });
  });

  it('uses config.integration and config.checkout as defaults', async () => {
    const { result } = create({}, { integration: 'standard', checkout: { name: 'Acme' } });
    const checkout = (await result).checkout;
    expect(checkout).toMatchObject({ integration: 'standard', options: { name: 'Acme' } });
    expect(checkout).not.toHaveProperty('options.callback_url');
  });

  it('builds hosted checkout form fields', async () => {
    const { result } = create({
      integration: 'hosted',
      callbackUrl,
      notes: { 'shipping address': 'Bangalore' },
      razorpayCheckout: { name: 'Acme', prefill },
    });
    expect((await result).checkout).toEqual({
      integration: 'hosted',
      method: 'POST',
      url: 'https://api.razorpay.com/v1/checkout/embedded',
      fields: {
        key_id: 'rzp_test_key',
        order_id: 'order_1',
        amount: '49999',
        currency: 'INR',
        name: 'Acme',
        'prefill[name]': 'Gaurav',
        'prefill[email]': 'g@example.com',
        'prefill[contact]': '+919876543210',
        callback_url: callbackUrl,
        'notes[shipping address]': 'Bangalore',
      },
    });
  });

  it('builds embedded checkout that redirects to the callback', async () => {
    const { result } = create({
      integration: 'embedded',
      callbackUrl,
      razorpayCheckout: { prefill },
      razorpayPaymentDetails: { type: 'netbanking', bank: 'HDFC' },
    });
    expect((await result).checkout).toEqual({
      integration: 'embedded',
      scriptUrl: 'https://checkout.razorpay.com/v1/razorpay.js',
      options: { key: 'rzp_test_key', redirect: true },
      payment: {
        amount: 49999,
        currency: 'INR',
        order_id: 'order_1',
        email: 'g@example.com',
        contact: '+919876543210',
        callback_url: callbackUrl,
        method: 'netbanking',
        bank: 'HDFC',
      },
    });
  });

  it('builds custom checkout with a handler when there is no callback', async () => {
    const { result } = create({
      integration: 'custom',
      razorpayCheckout: { image: 'https://example.com/logo.png', prefill },
      razorpayPaymentDetails: {
        type: 'card',
        number: '4100280000001007',
        name: 'Gaurav',
        expiryMonth: '12',
        expiryYear: '30',
        cvv: '123',
      },
    });
    const checkout = (await result).checkout;
    expect(checkout).toMatchObject({
      integration: 'custom',
      options: { key: 'rzp_test_key', image: 'https://example.com/logo.png' },
      payment: {
        method: 'card',
        card: { number: '4100280000001007', name: 'Gaurav', expiry_month: '12', expiry_year: '30', cvv: '123' },
      },
    });
    expect(checkout).not.toHaveProperty('options.redirect');
    expect(checkout).not.toHaveProperty('payment.callback_url');
  });

  it.each([
    [
      { type: 'wallet', wallet: 'payzapp' },
      { method: 'wallet', wallet: 'payzapp' },
    ],
    [
      { type: 'upi', vpa: 'success@razorpay' },
      { method: 'upi', vpa: 'success@razorpay' },
    ],
    [
      { type: 'paylater', provider: 'lazypay' },
      { method: 'paylater', provider: 'lazypay' },
    ],
    [
      { type: 'cardless_emi', provider: 'hdfc' },
      { method: 'cardless_emi', provider: 'hdfc' },
    ],
  ] as const)('maps %j for custom checkout', async (details, expected) => {
    const { result } = create({
      integration: 'custom',
      razorpayCheckout: { prefill },
      razorpayPaymentDetails: details,
    });
    expect((await result).checkout).toMatchObject({ payment: expected });
  });

  it('sends a card as emi and omits an empty cvv', async () => {
    const { result } = create({
      integration: 'custom',
      razorpayCheckout: { prefill },
      razorpayPaymentDetails: {
        type: 'card',
        number: '4100280000001007',
        name: 'Gaurav',
        expiryMonth: '01',
        expiryYear: '30',
        cvv: '',
        emiDuration: 6,
      },
    });
    const payment = ((await result).checkout as { payment: Record<string, unknown> }).payment;
    expect(payment).toMatchObject({ method: 'emi', emi_duration: 6 });
    expect(payment['card']).not.toHaveProperty('cvv');
  });

  it.each<[string, Partial<CreateOrderParams>]>([
    ['unknown integration', { integration: 'nope' as never }],
    ['standard without a name', { integration: 'standard' }],
    [
      'standard cancelUrl without callbackUrl',
      { integration: 'standard', cancelUrl: callbackUrl, razorpayCheckout: { name: 'A' } },
    ],
    ['hosted without callbackUrl', { integration: 'hosted', razorpayCheckout: { name: 'A', prefill } }],
    ['hosted without contact', { integration: 'hosted', callbackUrl, razorpayCheckout: { name: 'A' } }],
    [
      'embedded without callbackUrl',
      { integration: 'embedded', razorpayCheckout: { prefill }, razorpayPaymentDetails: { type: 'upi', vpa: 'a@b' } },
    ],
    ['custom without payment details', { integration: 'custom', razorpayCheckout: { prefill } }],
    [
      'custom with a bad card',
      {
        integration: 'custom',
        razorpayCheckout: { prefill },
        razorpayPaymentDetails: { type: 'card', number: '41', name: 'G', expiryMonth: '12', expiryYear: '30' },
      },
    ],
  ])('rejects %s before creating an order', async (_label, params) => {
    const { result, httpClient } = create(params);
    await expect(result).rejects.toThrow(ValidationError);
    expect(httpClient).not.toHaveBeenCalled();
  });

  describe('paymentTypes', () => {
    const standard = { integration: 'standard', razorpayCheckout: { name: 'Acme' } } as const;
    const display = async (paymentTypes?: CreateOrderParams['paymentTypes']) => {
      const { result } = create({ ...standard, paymentTypes });
      return ((await result).checkout as { options: Record<string, any> }).options['config'];
    };

    it('shows every method when none or an empty list is given', async () => {
      expect(await display()).toBeUndefined();
      expect(await display([])).toBeUndefined();
    });

    it('limits standard checkout to the chosen methods', async () => {
      expect(await display(['upi', 'netbanking', 'wallet', 'upi'])).toEqual({
        display: {
          blocks: {
            selected: {
              name: 'Pay using',
              instruments: [{ method: 'upi' }, { method: 'netbanking' }, { method: 'wallet' }],
            },
          },
          sequence: ['block.selected'],
          preferences: { show_default_blocks: false },
        },
      });
    });

    it('maps card, credit_card and debit_card', async () => {
      const instruments = async (types: CreateOrderParams['paymentTypes']) =>
        (await display(types)).display.blocks.selected.instruments;
      expect(await instruments(['card'])).toEqual([{ method: 'card' }]);
      expect(await instruments(['credit_card'])).toEqual([{ method: 'card', types: ['credit'] }]);
      expect(await instruments(['debit_card', 'upi'])).toEqual([
        { method: 'card', types: ['debit'] },
        { method: 'upi' },
      ]);
      expect(await instruments(['credit_card', 'debit_card'])).toEqual([
        { method: 'card', types: ['credit', 'debit'] },
      ]);
      expect(await instruments(['credit_card', 'card'])).toEqual([{ method: 'card' }]);
    });

    it('checks the chosen instrument on embedded and custom checkout', async () => {
      const custom = (paymentTypes: CreateOrderParams['paymentTypes']) =>
        create({
          integration: 'custom',
          paymentTypes,
          razorpayCheckout: { prefill },
          razorpayPaymentDetails: { type: 'netbanking', bank: 'HDFC' },
        });
      await expect(custom(['netbanking', 'upi']).result).resolves.toMatchObject({
        checkout: { payment: { bank: 'HDFC' } },
      });
      await expect(custom([]).result).resolves.toBeDefined();
      const rejected = custom(['upi', 'card']);
      await expect(rejected.result).rejects.toThrow(/"netbanking" is not in paymentTypes/);
      expect(rejected.httpClient).not.toHaveBeenCalled();
    });

    it('treats emi as a separate method from card', async () => {
      const { result } = create({
        integration: 'custom',
        paymentTypes: ['card'],
        razorpayCheckout: { prefill },
        razorpayPaymentDetails: {
          type: 'card',
          number: '4100280000001007',
          name: 'G',
          expiryMonth: '12',
          expiryYear: '30',
          emiDuration: 3,
        },
      });
      await expect(result).rejects.toThrow(/"emi" is not in paymentTypes/);
    });

    it('rejects paymentTypes on hosted checkout and unknown types before creating an order', async () => {
      const hosted = create({
        integration: 'hosted',
        callbackUrl,
        paymentTypes: ['upi'],
        razorpayCheckout: { name: 'A', prefill },
      });
      await expect(hosted.result).rejects.toThrow(/hosted/);
      expect(hosted.httpClient).not.toHaveBeenCalled();

      const unknown = create({ ...standard, paymentTypes: ['bitcoin' as never] });
      await expect(unknown.result).rejects.toThrow(ValidationError);
      expect(unknown.httpClient).not.toHaveBeenCalled();
    });
  });

  it('does not echo card data in validation errors', async () => {
    const { result } = create({
      integration: 'custom',
      razorpayCheckout: { prefill },
      razorpayPaymentDetails: { type: 'card', number: '4111abc', name: 'G', expiryMonth: '12', expiryYear: '30' },
    });
    await expect(result).rejects.toThrow(/number must be 12-19 digits/);
    await expect(result).rejects.not.toThrow(/4111abc/);
  });
});

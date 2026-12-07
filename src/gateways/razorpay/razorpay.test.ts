import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../errors.js';
import { createHmacSignature } from '../../security/signature.js';
import { gateway } from '../../core/payment-gateway.js';

const config = { keyId: 'rzp_test_key', keySecret: 'secret' };
const gateway_type = 'razorpay' as const;

describe('RazorpayGateway signatures', () => {
  it('verifies a checkout signature', () => {
    const signature = createHmacSignature('order_1|pay_1', config.keySecret);
    expect(gateway.verifyPayment({ gateway_type, orderId: 'order_1', paymentId: 'pay_1', signature, config })).toBe(
      true,
    );
    expect(gateway.verifyPayment({ gateway_type, orderId: 'order_1', paymentId: 'pay_2', signature, config })).toBe(
      false,
    );
  });

  it('returns false instead of throwing for a missing signature', () => {
    expect(gateway.verifyPayment({ gateway_type, orderId: 'o', paymentId: 'p', signature: '', config })).toBe(false);
  });

  it('requires credentials', () => {
    expect(() =>
      gateway.verifyPayment({
        gateway_type,
        orderId: 'o',
        paymentId: 'p',
        signature: 's',
        config: { keyId: '', keySecret: '' },
      }),
    ).toThrow(ValidationError);
  });

  it('rejects an unknown gateway_type', () => {
    const params = { gateway_type: 'nope', orderId: 'o', paymentId: 'p', signature: 's', config };
    // @ts-expect-error unsupported gateway
    expect(() => gateway.verifyPayment(params)).toThrow(/Unsupported/);
  });
});

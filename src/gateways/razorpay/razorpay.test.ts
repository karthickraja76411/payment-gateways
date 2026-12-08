import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../errors.js';
import { gateway } from '../../core/payment-gateway.js';

const config = { keyId: 'rzp_test_key', keySecret: 'secret' };
const gateway_type = 'razorpay' as const;

describe('RazorpayGateway', () => {
  it('requires credentials', async () => {
    await expect(
      gateway.fetchOrder({ gateway_type, order_id: 'o', config: { keyId: '', keySecret: '' } }),
    ).rejects.toThrow(ValidationError);
  });

  it('rejects an unknown gateway_type', () => {
    const params = { gateway_type: 'nope', order_id: 'o', config };
    // @ts-expect-error unsupported gateway
    expect(() => gateway.fetchOrder(params)).toThrow(/Unsupported/);
  });
});

import type { WithConfig } from '../../core/gateway-types.js';
import type { Gateway } from '../../interfaces/gateway.interface.js';
import type { FetchOrderParams, FetchPaymentParams } from '../../interfaces/payment.interface.js';
import type { Order, PaymentDetails } from '../../interfaces/response.interface.js';
import { toOrder, toPayment } from './razorpay.mapper.js';
import { resolveConfig } from './razorpay.config.js';
import * as payment from './razorpay.payment.js';
import type { RazorpayCapturePaymentParams, RazorpayConfig, RazorpayCreateOrderParams } from './razorpay.types.js';

type Req<P> = P & WithConfig<RazorpayConfig>;

export class RazorpayGateway implements Gateway<'razorpay'> {
  readonly name = 'razorpay' as const;

  async createOrder({ config, ...params }: Req<RazorpayCreateOrderParams>): Promise<Order> {
    const { order, checkout } = await payment.createOrderWithCheckout(params, resolveConfig(config));
    return { ...toOrder(order), ...(checkout && { checkout }) };
  }

  async fetchOrder({ config, ...params }: Req<FetchOrderParams>): Promise<Order> {
    return toOrder(await payment.fetchOrder(params, resolveConfig(config)));
  }

  async fetchPayment({ config, ...params }: Req<FetchPaymentParams>): Promise<PaymentDetails> {
    return toPayment(await payment.fetchPayment(params, resolveConfig(config)));
  }

  async capturePayment({ config, ...params }: Req<RazorpayCapturePaymentParams>): Promise<PaymentDetails> {
    return toPayment(await payment.capturePayment(params, resolveConfig(config)));
  }
}

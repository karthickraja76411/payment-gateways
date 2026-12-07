import type { WithConfig } from '../../core/gateway-types.js';
import type { Gateway } from '../../interfaces/gateway.interface.js';
import type {
  CapturePaymentParams,
  CreateOrderParams,
  FetchOrderParams,
  FetchPaymentParams,
  VerifyPaymentParams,
} from '../../interfaces/payment.interface.js';
import type { FetchRefundParams, RefundPaymentParams } from '../../interfaces/refund.interface.js';
import type { Order, PaymentDetails, RefundDetails } from '../../interfaces/response.interface.js';
import { toOrder, toPayment, toRefund } from './razorpay.mapper.js';
import { resolveConfig } from './razorpay.config.js';
import * as payment from './razorpay.payment.js';
import * as refund from './razorpay.refund.js';
import type { RazorpayConfig } from './razorpay.types.js';

type Req<P> = P & WithConfig<RazorpayConfig>;

export class RazorpayGateway implements Gateway<RazorpayConfig> {
  readonly name = 'razorpay' as const;

  async createOrder({ config, ...params }: Req<CreateOrderParams>): Promise<Order> {
    const { order, checkout } = await payment.createOrderWithCheckout(params, resolveConfig(config));
    return { ...toOrder(order), ...(checkout && { checkout }) };
  }

  async fetchOrder({ config, ...params }: Req<FetchOrderParams>): Promise<Order> {
    return toOrder(await payment.fetchOrder(params, resolveConfig(config)));
  }

  verifyPayment({ config, ...params }: Req<VerifyPaymentParams>): boolean {
    return payment.verifyPaymentSignature(params, resolveConfig(config));
  }

  async fetchPayment({ config, ...params }: Req<FetchPaymentParams>): Promise<PaymentDetails> {
    return toPayment(await payment.fetchPayment(params, resolveConfig(config)));
  }

  async capturePayment({ config, ...params }: Req<CapturePaymentParams>): Promise<PaymentDetails> {
    return toPayment(await payment.capturePayment(params, resolveConfig(config)));
  }

  async refundPayment({ config, ...params }: Req<RefundPaymentParams>): Promise<RefundDetails> {
    return toRefund(await refund.refundPayment(params, resolveConfig(config)));
  }

  async fetchRefund({ config, ...params }: Req<FetchRefundParams>): Promise<RefundDetails> {
    return toRefund(await refund.fetchRefund(params, resolveConfig(config)));
  }
}

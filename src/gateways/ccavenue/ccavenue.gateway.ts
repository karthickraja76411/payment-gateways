import type { WithConfig } from '../../core/gateway-types.js';
import type { Gateway } from '../../interfaces/gateway.interface.js';
import type { CapturePaymentParams, FetchOrderParams, FetchPaymentParams } from '../../interfaces/payment.interface.js';
import type { Order, PaymentDetails } from '../../interfaces/response.interface.js';
import { toOrder, toPayment } from './ccavenue.mapper.js';
import { resolveConfig } from './ccavenue.config.js';
import * as payment from './ccavenue.payment.js';
import type { CCAvenueConfig, CCAvenueCreateOrderParams } from './ccavenue.types.js';

type Req<P> = P & WithConfig<CCAvenueConfig>;

export class CCAvenueGateway implements Gateway<'ccavenue'> {
  readonly name = 'ccavenue' as const;

  async createOrder({ config, ...params }: Req<CCAvenueCreateOrderParams>): Promise<Order> {
    return payment.createOrder(params, resolveConfig(config));
  }

  async fetchOrder({ config, ...params }: Req<FetchOrderParams>): Promise<Order> {
    return toOrder(await payment.fetchOrder(params, resolveConfig(config)));
  }

  async fetchPayment({ config, ...params }: Req<FetchPaymentParams>): Promise<PaymentDetails> {
    return toPayment(await payment.fetchPayment(params, resolveConfig(config)));
  }

  async capturePayment({ config, ...params }: Req<CapturePaymentParams>): Promise<PaymentDetails> {
    return toPayment(await payment.capturePayment(params, resolveConfig(config)));
  }
}

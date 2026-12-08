import type {
  CapturePaymentParamsMap,
  CreateOrderParamsMap,
  GatewayConfigMap,
  GatewayName,
  WithConfig,
} from '../core/gateway-types.js';
import type { FetchOrderParams, FetchPaymentParams } from './payment.interface.js';
import type { Order, PaymentDetails } from './response.interface.js';

/** Stateless: credentials are supplied via `config` on every call. */
export interface Gateway<K extends GatewayName> {
  readonly name: string;
  createOrder(params: CreateOrderParamsMap[K] & WithConfig<GatewayConfigMap[K]>): Promise<Order>;
  fetchOrder(params: FetchOrderParams & WithConfig<GatewayConfigMap[K]>): Promise<Order>;
  fetchPayment(params: FetchPaymentParams & WithConfig<GatewayConfigMap[K]>): Promise<PaymentDetails>;
  capturePayment(params: CapturePaymentParamsMap[K] & WithConfig<GatewayConfigMap[K]>): Promise<PaymentDetails>;
}

import { ValidationError } from '../errors.js';
import { CCAvenueGateway } from '../gateways/ccavenue/ccavenue.gateway.js';
import { RazorpayGateway } from '../gateways/razorpay/razorpay.gateway.js';
import type { Gateway } from '../interfaces/gateway.interface.js';
import type {
  CapturePaymentParams,
  CreateOrderParams,
  FetchOrderParams,
  FetchPaymentParams,
  VerifyPaymentParams,
} from '../interfaces/payment.interface.js';
import type { FetchRefundParams, RefundPaymentParams } from '../interfaces/refund.interface.js';
import type { Order, PaymentDetails, RefundDetails } from '../interfaces/response.interface.js';
import type { GatewayConfigMap, GatewayName, GatewayRequest } from './gateway-types.js';

const implementations: { [K in GatewayName]: Gateway<GatewayConfigMap[K]> } = {
  razorpay: new RazorpayGateway(),
  ccavenue: new CCAvenueGateway(),
};

function resolve<K extends GatewayName>(type: K): Gateway<GatewayConfigMap[K]> {
  const implementation = implementations[type];
  if (!implementation) throw new ValidationError(`Unsupported gateway_type: ${String(type)}`);
  return implementation;
}

/** Single entry point: every call names its gateway via `gateway_type` and supplies its own credentials. */
export class PaymentGateway {
  createOrder<K extends GatewayName>(params: CreateOrderParams & GatewayRequest<K>): Promise<Order> {
    return resolve(params.gateway_type).createOrder(params);
  }

  fetchOrder<K extends GatewayName>(params: FetchOrderParams & GatewayRequest<K>): Promise<Order> {
    return resolve(params.gateway_type).fetchOrder(params);
  }

  verifyPayment<K extends GatewayName>(params: VerifyPaymentParams & GatewayRequest<K>): boolean {
    return resolve(params.gateway_type).verifyPayment(params);
  }

  fetchPayment<K extends GatewayName>(params: FetchPaymentParams & GatewayRequest<K>): Promise<PaymentDetails> {
    return resolve(params.gateway_type).fetchPayment(params);
  }

  capturePayment<K extends GatewayName>(params: CapturePaymentParams & GatewayRequest<K>): Promise<PaymentDetails> {
    return resolve(params.gateway_type).capturePayment(params);
  }

  refundPayment<K extends GatewayName>(params: RefundPaymentParams & GatewayRequest<K>): Promise<RefundDetails> {
    return resolve(params.gateway_type).refundPayment(params);
  }

  fetchRefund<K extends GatewayName>(params: FetchRefundParams & GatewayRequest<K>): Promise<RefundDetails> {
    return resolve(params.gateway_type).fetchRefund(params);
  }
}

export const gateway = new PaymentGateway();

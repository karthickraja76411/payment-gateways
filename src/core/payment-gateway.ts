import { ValidationError } from '../errors.js';
import { CCAvenueGateway } from '../gateways/ccavenue/ccavenue.gateway.js';
import { RazorpayGateway } from '../gateways/razorpay/razorpay.gateway.js';
import type { Gateway } from '../interfaces/gateway.interface.js';
import type { FetchOrderParams, FetchPaymentParams } from '../interfaces/payment.interface.js';
import type { Order, PaymentDetails } from '../interfaces/response.interface.js';
import type { CapturePaymentParamsMap, CreateOrderParamsMap, GatewayName, GatewayRequest } from './gateway-types.js';

const implementations: { [K in GatewayName]: Gateway<K> } = {
  razorpay: new RazorpayGateway(),
  ccavenue: new CCAvenueGateway(),
};

function resolve<K extends GatewayName>(type: K): Gateway<K> {
  const implementation = implementations[type];
  if (!implementation) throw new ValidationError(`Unsupported gateway_type: ${String(type)}`);
  return implementation;
}

/** Single entry point: every call names its gateway via `gateway_type` and supplies its own credentials. */
export class PaymentGateway {
  createOrder<K extends GatewayName>(params: CreateOrderParamsMap[K] & GatewayRequest<K>): Promise<Order> {
    return resolve(params.gateway_type).createOrder(params);
  }

  fetchOrder<K extends GatewayName>(params: FetchOrderParams & GatewayRequest<K>): Promise<Order> {
    return resolve(params.gateway_type).fetchOrder(params);
  }

  fetchPayment<K extends GatewayName>(params: FetchPaymentParams & GatewayRequest<K>): Promise<PaymentDetails> {
    return resolve(params.gateway_type).fetchPayment(params);
  }

  capturePayment<K extends GatewayName>(
    params: CapturePaymentParamsMap[K] & GatewayRequest<K>,
  ): Promise<PaymentDetails> {
    return resolve(params.gateway_type).capturePayment(params);
  }
}

export const gateway = new PaymentGateway();

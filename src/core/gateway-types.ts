import type { GATEWAYS } from '../constants/gateway.constants.js';
import type { CapturePaymentParams } from '../interfaces/payment.interface.js';
import type { CCAvenueConfig, CCAvenueCreateOrderParams } from '../gateways/ccavenue/ccavenue.types.js';
import type {
  RazorpayCapturePaymentParams,
  RazorpayConfig,
  RazorpayCreateOrderParams,
} from '../gateways/razorpay/razorpay.types.js';

export type GatewayName = (typeof GATEWAYS)[keyof typeof GATEWAYS];

export interface GatewayConfigMap {
  razorpay: RazorpayConfig;
  ccavenue: CCAvenueConfig;
}

/** The `createOrder` and `capturePayment` params differ per gateway; the other calls share one shape. */
export interface CreateOrderParamsMap {
  razorpay: RazorpayCreateOrderParams;
  ccavenue: CCAvenueCreateOrderParams;
}

export interface CapturePaymentParamsMap {
  razorpay: RazorpayCapturePaymentParams;
  ccavenue: CapturePaymentParams;
}

export type WithConfig<TConfig> = { config: TConfig };

/** Selects the gateway and carries its credentials; `config` is typed by `gateway_type`. */
export type GatewayRequest<K extends GatewayName> = {
  gateway_type: K;
  config: GatewayConfigMap[K];
};

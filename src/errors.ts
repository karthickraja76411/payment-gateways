/** Base class for every error thrown by this package. */
export class PaymentGatewayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentGatewayError';
  }
}

/** Invalid input, configuration or an unusable gateway response. */
export class ValidationError extends PaymentGatewayError {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** A signature or encrypted payload could not be authenticated. */
export class SignatureError extends PaymentGatewayError {
  constructor(message: string) {
    super(message);
    this.name = 'SignatureError';
  }
}

/** The operation is not offered by the selected gateway. */
export class UnsupportedOperationError extends PaymentGatewayError {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedOperationError';
  }
}

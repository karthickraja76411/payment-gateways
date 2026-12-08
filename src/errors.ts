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

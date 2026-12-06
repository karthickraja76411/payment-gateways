# payment-gateway

Stateless payment gateway client built on the gateways' REST APIs (no vendor SDKs). Credentials are passed on every call; nothing is stored. Currently supported: Razorpay and CCAvenue. Node.js only (uses `node:crypto`).

```ts
import { gateway } from '@karthickraja76411/payment-gateway';

const gateway_type = 'razorpay';
const config = {
  keyId: process.env.RAZORPAY_KEY_ID!,
  keySecret: process.env.RAZORPAY_KEY_SECRET!,
  webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET, // only for webhooks
};

// Amount and currency are sent as-is; Razorpay needs an integer in paise (49999 = INR 499.99), anything else is rejected locally.
const order = await gateway.createOrder({ gateway_type, amount: 49999, currency: 'INR', receipt: 'rcpt_1', config });

// After client-side checkout, verify the callback signature on your server (returns false when invalid or missing).
const ok = gateway.verifyPayment({ gateway_type, orderId, paymentId, signature, config });

await gateway.capturePayment({ gateway_type, paymentId, amount: 49999, currency: 'INR', config });
await gateway.refundPayment({ gateway_type, paymentId, amount: 100, config }); // omit amount for a full refund

// Webhooks: pass the raw request body and the X-Razorpay-Signature header. Throws `SignatureError` when invalid.
const event = gateway.parseWebhook({ gateway_type, body: rawBody, signature, config });
```

Also available: `fetchOrder`, `fetchPayment`, `fetchRefund`, `verifyWebhook`.

Pass `idempotencyKey` to `createOrder`, `capturePayment` or `refundPayment` to send `X-Razorpay-Idempotency-Key`; those POSTs are then retried on transient failures.

## CCAvenue

```ts
const gateway_type = 'ccavenue';
const config = {
  merchantId: process.env.CCAVENUE_MERCHANT_ID!,
  accessCode: process.env.CCAVENUE_ACCESS_CODE!,
  workingKey: process.env.CCAVENUE_WORKING_KEY!,
  redirectUrl: 'https://example.com/payment/return',
  sandbox: true, // test environment
};

// No server-side order exists: this builds the encrypted checkout request.
const order = await gateway.createOrder({ gateway_type, amount: 499.99, currency: 'INR', receipt: 'ORDER123', config });
const { url, encRequest, accessCode } = order.checkout!; // POST these from the browser

// On the redirect URL, pass the posted `encResponse` as `signature`.
const ok = gateway.verifyPayment({ gateway_type, orderId, paymentId: trackingId, signature: encResponse, config });

// Notifications are encrypted, not signed: pass the raw body; `signature` is unused.
const event = gateway.parseWebhook({ gateway_type, body: rawBody, signature: '', config });
```

Notes:

- `paymentId` is CCAvenue's reference number (`tracking_id`); `orderId` is your `order_id`.
- `createOrder` takes `callbackUrl`/`cancelUrl` (or the config defaults); `notes` map to `merchant_param1-5` (max 5).
- `capturePayment` confirms a pre-authorized order; `refundPayment` uses `receipt` as the unique `refund_ref_no`. Without `amount` it refunds the full order amount of a captured payment; pass `amount` after a partial refund.
- Amounts are sent with two decimals (`10` becomes `10.00`).
- `fetchRefund` is not supported by the CCAvenue API and rejects with `UnsupportedOperationError`.
- Callbacks and notifications are encrypted but carry no MAC or nonce, so a captured `encResponse` can be replayed. Before fulfilling an order, confirm it with `fetchOrder`.

## Logger webhook

Add `logger` to any call and the outcome (success or failure) is POSTed to your URL after the call finishes. Delivery never throws or changes the call's result.

```ts
await gateway.createOrder({
  gateway_type,
  amount: 49999,
  currency: 'INR',
  config,
  logger: { url: 'https://example.com/payment-logs', secret: process.env.LOG_SECRET, wait: true },
});
```

Options: `headers`, `secret` (HMAC-SHA256 of the body in `X-Payment-Gateway-Signature`), `timeout` (default 5000 ms), `wait` (await delivery before async calls resolve; sync calls like `verifyPayment` are always fire-and-forget), `httpClient` (custom transport). The URL must be https (http only for localhost); otherwise delivery is skipped. In serverless runtimes use `wait: true` so the process is not frozen before delivery.

Every operation emits the same payload (`PaymentLogEvent`): `event` (`create_order.success`, `verify_payment.failure`, ...), `operation`, `status`, `gateway`, `timestamp`, `durationMs`, `paymentStatus`, `references` (`orderId`/`paymentId`/`refundId`), `request`, `response` and `error`. Credentials, signatures, webhook bodies and the gateway's raw payload are never sent.

`error.code` is one of `GATEWAY_HTTP_ERROR`, `NETWORK_ERROR`, `TIMEOUT`, `VALIDATION_ERROR`, `SIGNATURE_MISMATCH`, `UNSUPPORTED_OPERATION`, `PAYMENT_FAILED` (a fetched/captured payment with status `failed`), `UNKNOWN_ERROR`. Values under keys such as `email`, `contact`, `phone`, `card` or `token` are redacted.

## Errors and HTTP

All errors extend `PaymentGatewayError`: `ValidationError` (bad input or config), `SignatureError` (`parseWebhook` on an unauthentic payload), `UnsupportedOperationError`, and `HttpError` (`status`, `code`, `data`; `status` is `0` for network errors and timeouts). `verifyPayment` and `verifyWebhook` return `false` instead of throwing for missing or wrong signatures.

GET requests (and CCAvenue read-only lookups) are retried by default with jittered exponential backoff, honoring `Retry-After`; other writes are not, to avoid duplicate orders or refunds. A POST that times out may still have succeeded on the gateway, so use an idempotency key where supported.

Set `httpClient` on a gateway `config` (or on `logger`) to replace the axios transport, e.g. for proxies or tests: `(req: HttpRequest) => Promise<HttpResponse>`; it must resolve for every HTTP status and reject with `HttpError` (status `0`) on network failures.

## Installation

npm install @karthickraja76411/payment-gateway

## NPM Package

https://www.npmjs.com/package/@karthickraja76411/payment-gateway
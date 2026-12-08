# payment-gateway

Unified Node.js and TypeScript client for the **Razorpay** and **CCAvenue** payment gateways. One API to create orders, fetch orders and payments, and capture payments, built on the gateways' REST APIs with no vendor SDKs. Supports UPI, cards, netbanking and wallets, plus every checkout integration of each gateway.

- Stateless: credentials are passed on every call and nothing is stored.
- Typed per gateway: `gateway_type` decides which params and config are accepted.
- Validates input locally before any request is sent.
- Node.js only (uses `node:crypto`).

```bash
npm install @karthickraja76411/payment-gateway
```

```ts
import { gateway } from '@karthickraja76411/payment-gateway';

const gateway_type = 'razorpay';
const config = {
  keyId: process.env.RAZORPAY_KEY_ID!,
  keySecret: process.env.RAZORPAY_KEY_SECRET!,
};

// Amount and currency are sent as-is; Razorpay needs an integer in paise (49999 = INR 499.99), anything else is rejected locally.
const order = await gateway.createOrder({ gateway_type, amount: 49999, currency: 'INR', receipt: 'rcpt_1', config });

await gateway.capturePayment({ gateway_type, paymentId, config }); // captures the full authorized amount
```

Also available: `fetchOrder`, `fetchPayment`.

Pass `idempotencyKey` to `createOrder` or `capturePayment` to send `X-Razorpay-Idempotency-Key`; those POSTs are then retried on transient failures.

### Razorpay integrations

Pass `integration` to `createOrder` (or set `config.integration`) to also get `order.checkout`, the instructions for the customer's browser. Without it no `checkout` is returned. The checkout input is validated before the order is created, so a bad request creates no order at Razorpay. Capture is the same for all four.

| `integration` | Customer experience                                       | `order.checkout`                  | Required inputs                                                  |
| ------------- | --------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------- |
| `standard`    | Razorpay popup (checkout.js)                              | `{ scriptUrl, options }`          | `razorpayCheckout.name`                                          |
| `hosted`      | Full-page redirect to Razorpay's hosted checkout          | `{ method: 'POST', url, fields }` | `name`, `callbackUrl`, `prefill.email`, `prefill.contact`        |
| `embedded`    | Your page picks the method; razorpay.js redirects back    | `{ scriptUrl, options, payment }` | `callbackUrl`, `prefill.email/contact`, `razorpayPaymentDetails` |
| `custom`      | Your own UI; result goes to a JS handler or `callbackUrl` | `{ scriptUrl, options, payment }` | `prefill.email/contact`, `razorpayPaymentDetails`                |

Display settings (`name`, `description`, `image`, `themeColor`, `prefill`) go in `razorpayCheckout` per order, with defaults in `config.checkout`. `callbackUrl` receives `razorpay_payment_id`, `razorpay_order_id` and `razorpay_signature` by POST.

```ts
// standard: add a `handler` in the browser, or pass `callbackUrl` to redirect instead.
const { checkout } = await gateway.createOrder({
  gateway_type,
  amount: 49999,
  currency: 'INR',
  integration: 'standard',
  config,
  razorpayCheckout: { name: 'Acme', prefill: { email: 'a@b.com', contact: '+919876543210' } },
});
// <script src="{{checkout.scriptUrl}}"></script>; new Razorpay({ ...checkout.options, handler }).open()

// hosted: <form method="POST" action="{{checkout.url}}"> with one hidden input per entry of checkout.fields

// embedded / custom: your page collects the method details server-side or client-side.
const { checkout } = await gateway.createOrder({
  gateway_type,
  amount: 49999,
  currency: 'INR',
  integration: 'custom',
  config,
  razorpayCheckout: { prefill: { email: 'a@b.com', contact: '+919876543210' } },
  razorpayPaymentDetails: { type: 'netbanking', bank: 'HDFC' }, // card | netbanking | wallet | upi | paylater | cardless_emi
});
// <script src="{{checkout.scriptUrl}}"></script>
// const rzp = new Razorpay(checkout.options);
// rzp.on('payment.success', (r) => ...); rzp.on('payment.error', (r) => ...);
// button.onclick = () => rzp.createPayment(checkout.payment); // must run inside a user click
```

Notes:

- `bank`, `wallet` and `provider` codes come from the methods enabled for your account (`razorpay.once('ready', (r) => r.methods)`).
- `embedded` and `custom` share razorpay.js: `embedded` always redirects to `callbackUrl` (`redirect: true`), `custom` redirects only when `callbackUrl` is given. For card payments with customer fee bearer, pass `callbackUrl`.
- Card data in `razorpayPaymentDetails` passes through your server, which brings PCI DSS obligations. Omit `cvv` for tokenised cards. UPI Collect (`vpa`) is deprecated by NPCI for most merchants; see Razorpay's migration notes.
- `order.checkout` is a union; narrow it on `checkout.integration` before reading `url`.
- `paymentTypes` limits the methods offered: any of `card` (credit and debit), `credit_card`, `debit_card`, `upi`, `netbanking`, `wallet`. Omit it, or pass `[]`, to show every method. `standard` shows only the listed ones (via `config.display` with `show_default_blocks: false`); `embedded` and `custom` reject a `razorpayPaymentDetails` that is not listed; `hosted` has no documented way to restrict methods and rejects `paymentTypes`.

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

// No server-side order exists: this builds the encrypted request for the chosen integration (see below).
const order = await gateway.createOrder({
  gateway_type,
  amount: 499.99,
  currency: 'INR',
  order_id: 'ORDER123',
  config,
});
const checkout = order.checkout!; // how to use it depends on `checkout.integration`, see below
```

Notes:

- `paymentId` is CCAvenue's reference number (`tracking_id`); `order_id` (in `fetchOrder`) is your `order_id`.
- `createOrder` takes `callbackUrl`/`cancelUrl` (or the config defaults); `notes` map to `merchant_param1-5` (max 5). Values must not contain `+`: CCAvenue answers it with a generic "Oops" page, so it is rejected locally with a `ValidationError`.
- `order_id` is CCAvenue's `order_id`: 1-30 characters, letters, digits, `-`, `/` or `_`. It is required and is never generated. CCAvenue does not check uniqueness, so keep it unique yourself. `receipt` is Razorpay-only and is not part of the CCAvenue params. `Order.receipt` is always `null`.
- `capturePayment` confirms a pre-authorized order.
- `createOrder` fields for CCAvenue (names as in the integration kit; all values are strings):

  | Field                                                                                                                                | Required                         | Rule                                                                                                                                                   |
  | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `amount`, `currency`, `order_id`                                                                                                     | yes                              | positive number, currency code, `order_id` as above                                                                                                    |
  | `callbackUrl`                                                                                                                        | yes, unless `config.redirectUrl` | sent as `redirect_url`                                                                                                                                 |
  | `cancelUrl`, `language`                                                                                                              | no                               | default to `config.cancelUrl` / `config.language`                                                                                                      |
  | `tid`                                                                                                                                | no                               | digits, up to 30; not sent when omitted                                                                                                                |
  | `promo_code`, `customer_identifier`                                                                                                  | no                               | up to 20 / 30 characters                                                                                                                               |
  | `billing_name`, `billing_address`, `billing_city`, `billing_state`, `billing_zip`, `billing_country`, `billing_tel`, `billing_email` | no                               | up to 60 / 150 / 30 / 30 / 15 / 50 / 20 / 70 characters; `zip` letters, digits, space, `-`; `tel` digits, space, `-`; `billing_email` must be an email |
  | `delivery_name`, `delivery_address`, `delivery_city`, `delivery_state`, `delivery_zip`, `delivery_country`, `delivery_tel`           | no                               | same limits as billing                                                                                                                                 |

- Amounts are sent with two decimals (`10` becomes `10.00`).
- Callbacks are encrypted but carry no MAC or nonce, so a captured `encResponse` can be replayed. Before fulfilling an order, confirm it with `fetchOrder`.

### CCAvenue integrations

`createOrder` supports the four methods of the CCAvenue Integration Document (v3.1). Pick one with `integration` per call, or set a default in `config.integration` (default `checkout_form`). The order id, amount, redirect URLs and `notes` are handled identically; only the browser step differs. `fetchOrder` and `capturePayment` are the same for all four.

| `integration`     | Customer experience                              | `checkout.method` | `checkout.url`                              | Card data touches your server |
| ----------------- | ------------------------------------------------ | ----------------- | ------------------------------------------- | ----------------------------- |
| `checkout_form`   | Redirected to CCAvenue's billing page            | `POST`            | CCAvenue checkout URL                       | No                            |
| `iframe`          | Billing page inside your own page                | `GET`             | Full iframe `src` (fields in the URL)       | No                            |
| `custom_checkout` | Your own form; the browser posts to CCAvenue     | `POST`            | CCAvenue checkout URL (with payment fields) | Yes (PCI DSS scope)           |
| `direct`          | Your own form; the browser goes straight to bank | `POST` or `GET`   | The bank's authentication page (`bankUrl`)  | Yes (PCI DSS scope)           |

`order.checkout` is a union; narrow it on `checkout.integration`:

- `checkout_form`, `iframe`, `custom_checkout`: `{ integration, method, url, encRequest, accessCode }`.
- `direct`: `{ integration, method, url, fields }`, the bank URL and the form fields to submit to it.

Render it in your frontend as shown below, and HTML-escape the values when you template them.

#### 1. Checkout form (redirect)

```ts
const { checkout } = await gateway.createOrder({ gateway_type, amount: 499.99, currency: 'INR', config });
```

```html
<form method="POST" action="{{checkout.url}}">
  <input type="hidden" name="encRequest" value="{{checkout.encRequest}}" />
  <input type="hidden" name="access_code" value="{{checkout.accessCode}}" />
</form>
<script>
  document.forms[0].submit();
</script>
```

CCAvenue then POSTs `encResponse` to your `redirectUrl` (or `cancelUrl`).

#### 2. iFrame

```ts
const { checkout } = await gateway.createOrder({
  gateway_type,
  integration: 'iframe',
  amount: 499.99,
  currency: 'INR',
  config,
});
```

```html
<iframe src="{{checkout.url}}" id="paymentFrame" width="482" height="450" frameborder="0" scrolling="no"></iframe>
<script>
  // CCAvenue posts its content height so the frame can be resized.
  window.addEventListener('message', (e) => {
    if (e.origin === 'https://secure.ccavenue.com' && e.data?.newHeight) {
      document.getElementById('paymentFrame').style.height = e.data.newHeight + 'px';
    }
  });
</script>
```

CCAvenue posts `encResponse` to your `redirectUrl` _inside the iframe_. That page must break out of the frame before showing the result, for example `<script>window.top.location.href = '/payment/result?...'</script>` (process `encResponse` on the server first). Use `https://test.ccavenue.com` as the message origin when `sandbox` is on. The package adds `integration_type=iframe_normal` to the request, which CCAvenue requires for iframe checkout, and puts `Merchant_Id`, `encRequest` and `access_code` in the URL.

#### 3. Custom checkout (seamless)

Your own form collects the customer's choice and details; pass it as `paymentDetails`. The package validates it, encrypts it with the working key, and returns the POST for the browser to submit. Card data is never logged or returned in plain text, but it does pass through your server: CCAvenue must enable this method for your account and you are responsible for PCI DSS compliance.

Build the option list from CCAvenue's `command=getJsonData&access_code=...&currency=...&amount=...` endpoint (a JSONP call made from the browser, see the Integration Document). It answers `Invalid url.` unless the request comes from the domain registered in your CCAvenue account. For each option it gives `cardName`, `status` (`DOWN` options must be disabled) and `dataAcceptedAt`; send `dataAccept: 'Y'` when `dataAcceptedAt` is `CCAvenue`, otherwise `'N'`. Use the `cardName` exactly as listed (for example `Avenues Test for New TC` for the sandbox net banking option); an unknown name gives "Payment option is not allocated".

```ts
const { checkout } = await gateway.createOrder({
  gateway_type,
  integration: 'custom_checkout',
  amount: 499.99,
  currency: 'INR',
  config,
  paymentDetails: {
    type: 'card', // 'netbanking' | 'cashcard' | 'mobile' | 'upi' | 'wallet', see `CCAvenuePaymentDetails`
    dataAccept: 'N',
    cardName: 'Visa',
    cardNumber: '4111111111111111',
    expiryMonth: '12',
    expiryYear: '2030',
    cvv: '123',
  },
});
```

Submit it exactly like the checkout form (`<form method="POST" action="{{checkout.url}}">` with `encRequest` and `access_code`). The customer is then taken to the bank for authentication and returned to your `redirectUrl`.

#### 4. Direct Connect

Same inputs as custom checkout, but the payment is not routed through CCAvenue's pages. `createOrder` makes a server-to-server call (`command=initiatePayloadTransaction`) and returns the bank request payload; your page submits it to the bank's 3-D Secure/authentication page. CCAvenue then receives the result from the bank and posts it to your `redirectUrl`. Optionally pass `device: 'MOB' | 'PC'` (`device_parameter`).

Direct Connect has to be enabled on your CCAvenue account. If it is not, CCAvenue answers the payload call with an empty body and `createOrder` rejects with `HttpError: CCAvenue: empty payload response (Direct Connect is probably not enabled for this account)`. Ask CCAvenue support to enable it, or use `custom_checkout` meanwhile.

```ts
const { checkout } = await gateway.createOrder({
  gateway_type,
  integration: 'direct',
  amount: 499.99,
  currency: 'INR',
  config, Test for New TC
  device: 'PC',
  paymentDetails: { type: 'netbanking', dataAccept: 'Y', bankName: 'AvenuesTest' },
});
// checkout = { integration: 'direct', method, url: bankUrl, fields }
```

```html
<form method="{{checkout.method}}" action="{{checkout.url}}">
  <!-- one hidden input per entry of checkout.fields -->
  <input type="hidden" name="{{name}}" value="{{value}}" />
</form>
<script>
  document.forms[0].submit();
</script>
```

The bank URL must be `https`; anything else is rejected with `HttpError`. Because this call is a POST it is not retried unless you set `config.retries`; a timed-out call may still have registered the order at CCAvenue.

#### Notes on the Integration Document

- `cardName`, `bankName` and similar must come from the options CCAvenue returns for your account.
- `upi` and `wallet` are not in the v3.1 document; their codes (`OPTUPI`, `OPTWLT`) follow CCAvenue's current kits and are accepted by the sandbox.
- `custom_checkout` posts to the same URL as `checkout_form` (`transaction.do?command=initiateTransaction`); the payment fields in `encRequest` skip CCAvenue's payment selection. The separate `initTrans` endpoint used by some kits is not used.
- `paymentTypes` (`credit_card`, `debit_card`, `upi`, `netbanking`, `wallet`; omit or `[]` for all). `checkout_form` and `iframe` send it as CCAvenue's `payment_option`, which limits the page to exactly one option (verified against the sandbox: a list makes CCAvenue answer with its "Oops" page), so pass a single type; `card` means credit and debit and is therefore rejected there. `custom_checkout` and `direct` accept several and reject a `paymentDetails` outside the list.
- Not supported yet: billing and shipping details, `promo_code`, `tid`, vault (`customer_identifier`), standing instructions (`si_*`) and the shopping-cart links.

#### Architecture

```mermaid
flowchart LR
  A["gateway.createOrder (integration)"] --> B[CCAvenueGateway]
  B --> C["ccavenue.payment.createOrder"]
  C --> D["ccavenue.request: validate + build order fields"]
  C --> E["integrations/resolveIntegration"]
  E --> F[checkout-form]
  E --> G["iframe (+ integration_type)"]
  E --> H["custom-checkout (+ payment-fields)"]
  E --> J["direct (+ payment-fields, server call)"]
  F & G & H --> I["encrypt with working key -> Order.checkout"]
  J --> K["initiatePayloadTransaction -> bank payload -> Order.checkout"]
```

- `ccavenue.request.ts` validates input and builds the fields common to every integration, plus the encryption step.
- `integrations/` holds one strategy per integration, each implementing `CheckoutIntegration` (`integration.ts`). `payment-fields.ts` is shared by `custom-checkout` and `direct`. `index.ts` is the registry.
- To add an integration: add a `CCAvenueIntegration` value, implement `CheckoutIntegration` in a new file, and register it in `integrations/index.ts`.

### CCAvenue sample payloads and responses

All samples use a sandbox config with placeholder credentials and a mocked CCAvenue; values such as ids and timestamps are illustrative. `raw` (the untouched gateway payload) is omitted from the results below. Dates are `Date` objects, shown here as ISO strings.

```ts
const config = {
  merchantId: '2440454',
  accessCode: 'AVXX00XX00XX00XX00',
  workingKey: '<working key>',
  redirectUrl: 'https://example.com/payment/return',
  sandbox: true,
};
```

#### createOrder

Request:

```ts
await gateway.createOrder({
  gateway_type: 'ccavenue',
  amount: 499.99,
  currency: 'INR',
  order_id: 'ORDER123',
  notes: { cart: 'c1', user: 'u1' },
  config,
});
```

Result (the same `Order` for every integration; only `checkout` differs):

```json
{
  "id": "ORDER123",
  "amount": 499.99,
  "amountPaid": 0,
  "amountDue": 499.99,
  "currency": "INR",
  "receipt": null,
  "status": "created",
  "attempts": 0,
  "notes": { "cart": "c1", "user": "u1" },
  "createdAt": "2026-12-06T11:27:12.856Z",
  "checkout": {
    "integration": "checkout_form",
    "method": "POST",
    "url": "https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction",
    "encRequest": "bae499fcb124e680f01aed35…",
    "accessCode": "AVXX00XX00XX00XX00"
  }
}
```

`encRequest` is the AES-encrypted form of the request below (hex, shortened here). You never build it yourself; it is shown so you know what CCAvenue receives:

```json
{
  "merchant_id": "2440454",
  "order_id": "ORDER123",
  "currency": "INR",
  "amount": "499.99",
  "redirect_url": "https://example.com/payment/return",
  "cancel_url": "https://example.com/payment/return",
  "language": "EN",
  "merchant_param1": "c1",
  "merchant_param2": "u1"
}
```

`checkout` per integration (same request in `encRequest`, plus the fields noted):

```jsonc
// integration: 'iframe'. Also adds "integration_type": "iframe_normal" to the encrypted request.
{
  "integration": "iframe",
  "method": "GET",
  "url": "https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction&Merchant_Id=2440454&encRequest=<hex>&access_code=AVXX00XX00XX00XX00",
  "encRequest": "bae499fcb124e680f01aed35…",
  "accessCode": "AVXX00XX00XX00XX00"
}

// integration: 'custom_checkout', paymentDetails: { type: 'card', ... }
{
  "integration": "custom_checkout",
  "method": "POST",
  "url": "https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction",
  "encRequest": "bae499fcb124e680f01aed35…",
  "accessCode": "AVXX00XX00XX00XX00"
}

// integration: 'direct', paymentDetails: { type: 'netbanking', ... }, device: 'PC'
{
  "integration": "direct",
  "method": "POST",
  "url": "https://bank.example.com/auth",
  "fields": { "PaReq": "eJxVUt9v", "MD": "8841" }
}
```

The encrypted request of `custom_checkout` and `direct` also carries the payment fields. For a card (test card number):

```ts
paymentDetails: {
  type: 'card',
  dataAccept: 'N',
  cardName: 'Visa',
  cardNumber: '4111111111111111',
  expiryMonth: '12',
  expiryYear: '2030',
  cvv: '123',
}
```

```json
{
  "...": "order fields as above",
  "payment_option": "OPTCRDC",
  "card_name": "Visa",
  "card_number": "4111111111111111",
  "expiry_month": "12",
  "expiry_year": "2030",
  "cvv_number": "123",
  "card_type": "CRDC",
  "data_accept": "N"
}
```

For `direct` with `paymentDetails: { type: 'netbanking', dataAccept: 'Y', bankName: 'Avenues Test for New TC' }` and `device: 'PC'` the extra fields are `payment_option: "OPTNBK"`, `card_name: "Avenues Test for New TC"`, `card_type: "NBK"`, `data_accept: "Y"` and `device_parameter: "PC"`. In `direct` mode CCAvenue's reply to the server call (`initiatePayloadTransaction`) is what becomes `checkout`:

```json
{ "method": "POST", "bankUrl": "https://bank.example.com/auth", "data": { "PaReq": "eJxVUt9v", "MD": "8841" } }
```

#### fetchOrder and fetchPayment

These call CCAvenue's `orderStatusTracker` API. For an order paid by card, CCAvenue's decrypted result is, for example:

```json
{
  "Order_Status_Result": {
    "status": 0,
    "reference_no": "114001234567",
    "order_no": "ORDER123",
    "order_currncy": "INR",
    "order_amt": "499.99",
    "order_date_time": "2026-12-06 16:20:10",
    "order_status": "Successful",
    "order_bank_ref_no": "9988776655",
    "order_card_name": "Visa",
    "order_bill_email": "a@b.co",
    "order_bill_tel": "9876543210"
  }
}
```

`fetchOrder({ order_id: 'ORDER123' })` returns:

```json
{
  "id": "ORDER123",
  "amount": 499.99,
  "amountPaid": 499.99,
  "amountDue": 0,
  "currency": "INR",
  "receipt": null,
  "status": "paid",
  "attempts": 1,
  "notes": {},
  "createdAt": "2026-12-06T10:50:10.000Z"
}
```

`fetchPayment({ paymentId: '114001234567' })` returns:

```json
{
  "id": "114001234567",
  "order_id": "ORDER123",
  "amount": 499.99,
  "amountRefunded": 0,
  "currency": "INR",
  "status": "captured",
  "method": "Visa",
  "captured": true,
  "email": "a@b.co",
  "contact": "9876543210",
  "description": null,
  "errorCode": null,
  "errorDescription": null,
  "notes": {},
  "createdAt": "2026-12-06T10:50:10.000Z"
}
```

CCAvenue timestamps carry no zone and are read as Indian Standard Time (`2026-12-06 16:20:10` is `10:50:10Z`).

#### Errors

```jsonc
// notes: { mobile_prefix: '+91' }
{ "name": "ValidationError", "message": "notes.mobile_prefix must not contain \"+\" (CCAvenue rejects it)" }

// integration: 'direct' without paymentDetails
{ "name": "ValidationError", "message": "paymentDetails is required for the custom_checkout and direct integrations" }

// fetchOrder for an unknown order: CCAvenue's API-level failure
{ "name": "HttpError", "message": "CCAvenue: Order not found", "status": 200, "code": "51006" }
```

## Errors and HTTP

All errors extend `PaymentGatewayError`: `ValidationError` (bad input or config) and `HttpError` (`status`, `code`, `data`; `status` is `0` for network errors and timeouts).

GET requests (and CCAvenue read-only lookups) are retried by default with jittered exponential backoff, honoring `Retry-After`; other writes are not, to avoid duplicate orders. A POST that times out may still have succeeded on the gateway, so use an idempotency key where supported.

Set `httpClient` on a gateway `config` to replace the axios transport, e.g. for proxies or tests: `(req: HttpRequest) => Promise<HttpResponse>`; it must resolve for every HTTP status and reject with `HttpError` (status `0`) on network failures.

## NPM Package

https://www.npmjs.com/package/@karthickraja76411/payment-gateway

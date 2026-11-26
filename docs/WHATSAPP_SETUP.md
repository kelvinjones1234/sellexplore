# WhatsApp order alerts — setup guide

When a customer places an order, Sellexplore sends the store owner a WhatsApp
message via the WhatsApp Cloud API using the `new_order_alert` template. This
guide covers everything needed to go from "empty `.env` values" to real
deliveries.

## How it works

1. A customer places a Pay-on-Delivery order (`createOrderAction`) or completes an online Bachs Connect payment (`collection.succeeded` webhook at `/api/webhooks/bachs`).
2. `dispatchWhatsAppOrderAlert` builds the alert payload (including the customer's SellExplore/Bachs payment link when unpaid) and sends it best-effort (non-blocking; failures never roll back or block checkout).
3. Dispatch is gated on the store owner's **Profile → Notifications → New
   orders** toggle, and requires the store to have a phone number
   (**Store Details → Phone**).

Code locations:

- `src/lib/whatsapp.ts` — Graph API client + phone formatting.
- `src/actions/checkout.actions.tsx` — order creation + dispatch.
- `src/app/api/webhooks/whatsapp/route.ts` — webhook verification/signature.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `WHATSAPP_VERIFY_TOKEN` | Random string; must match the one pasted in the Meta webhook config. Already set. |
| `WHATSAPP_PHONE_NUMBER_ID` | Business phone number's ID (not the phone number itself). |
| `WHATSAPP_ACCESS_TOKEN` | System user token (starts with `EAA...`). |
| `WHATSAPP_APP_SECRET` | App secret used to verify inbound webhook signatures. |
| `PLATFORM_MODE` | The single demo/live switch driving WhatsApp (`demo` = simulated, no network; `live` = real Graph API calls). Omitted → `demo` in development, `live` in production. |

## 1. Create the Meta assets

1. Go to <https://developers.facebook.com/apps> and create an app.
2. Add the **WhatsApp** product to the app.
3. Create a **WhatsApp Business Account (WABA)** (or connect an existing one).
4. Add the business phone number that will send the alerts. Complete the
   number verification steps Meta requires.

## 2. Collect the credentials

In the app dashboard → **WhatsApp → API Setup**:

- **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`
- **Access token** → `WHATSAPP_ACCESS_TOKEN` (generate a token or use a system
  user token with `whatsapp_business_messaging` and
  `whatsapp_business_management` permissions)
- **App secret** (App → App settings → Basic) → `WHATSAPP_APP_SECRET`

Paste them into `.env`.

## 3. Configure the webhook

In **WhatsApp → Configuration → Webhook**:

- Callback URL: `https://<your-domain>/api/webhooks/whatsapp`
  (e.g. `https://sellexplore.shop/api/webhooks/whatsapp`)
- Verify token: the exact value of `WHATSAPP_VERIFY_TOKEN` from `.env`
- Subscribe to the `messages` field.

Click **Verify and save**. The GET handler answers Meta's challenge with the
matching token. Inbound `POST`s are HMAC-verified against
`WHATSAPP_APP_SECRET`; anything without a valid `X-Hub-Signature-256` is
rejected. (Inbound messages themselves are currently only logged — order
alerts are outbound only.)

## 4. Create the `new_order_alert` template

In **WABA → Message templates**, create a template that matches **exactly**
what `src/lib/whatsapp.ts` sends:

- **Category**: Utility
- **Name**: `new_order_alert`
- **Language**: English (UK) — `en_GB`
- **Body** (4 parameters):
  ```
  New order received!
  Order: {{1}}
  Store: {{2}}
  Items: {{3}}
  Total: {{4}}
  ```
- **Button**: one URL button. Set the URL to your order-detail page with a
  `{{1}}` suffix, e.g.:
  ```
  https://sellexplore.shop/dashboard/order/{{1}}
  ```

Submit for review. The template must be **approved** before it can be sent in
live mode. In demo mode no template exists on Meta's side, so none of this is
needed to test locally.

## 5. Register test recipients

Only numbers inside the WABA can receive template messages while the app is in
test mode:

1. In **WABA → Account tools → Phone numbers**, add the seller numbers you
   want to test with.
2. Make sure each store's **Store Details → Phone** is set, and each store
   owner has **Profile → Notifications → New orders** enabled.

## 6. Go live

1. Set `PLATFORM_MODE=live` in `.env`.
2. Restart the app. Place a test order against a store whose phone is a
   registered recipient.
3. Check the server logs for `✅ WhatsApp order alert dispatched
   successfully:` or the `❌` error variants.

## Troubleshooting

- `⚠️ WhatsApp API credentials missing` — `WHATSAPP_PHONE_NUMBER_ID` /
  `WHATSAPP_ACCESS_TOKEN` are unset (only printed in live mode).
- **Template not approved / not in `en_GB`** — Meta rejects the send. The
  template language and component count must match the code exactly.
- **`#100` error "Recipient phone number not in allowed list"** — add the
  number to the WABA, or the app isn't out of test mode yet.
- **Order placed but no message** — check the seller's **New orders** toggle,
  the store's **Phone** field, and that the recipient is registered.
- **Webhook verification fails** — confirm the token in Meta exactly matches
  `WHATSAPP_VERIFY_TOKEN`.
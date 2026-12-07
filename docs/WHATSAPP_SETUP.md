# WhatsApp order alerts — setup guide

When a customer places an order, SellExplore automatically sends the store owner a WhatsApp order alert via the Meta WhatsApp Cloud API using the **`store_new_order_alert`** utility template.

## How it works

1. A customer places a Pay-on-Delivery order (`createOrderAction` in `src/actions/checkout.actions.ts`) or completes an online Paystack payment (`charge.success` webhook at `/api/webhooks/paystack`, handled in `src/lib/payments/paystack/orders.service.ts`).
2. `dispatchWhatsAppOrderAlert` / `dispatchWhatsAppOrderAlertByOrderId` (`src/lib/orders/notifications.ts`) schedules `sendVendorOrderWhatsAppAlert` (`src/lib/whatsapp/cloud-order-alert.ts`) inside Next.js `after()` so WhatsApp latency or outages never block checkout or fail payment webhooks.
3. Dispatch is **enabled by default** (opt-out) unless the seller disables **Profile → Notifications → New orders** (`{ new_order: false }`), and resolves the vendor phone in priority order: **Store Details → Phone** → **Store Details → Social Links → WhatsApp** → **Owner Phone**.

Code locations:

- `src/lib/whatsapp/cloud-order-alert.ts` — Meta Graph API client, phone normalization, parameter sanitization, and `store_new_order_alert` payload builder.
- `src/lib/orders/notifications.ts` — Preference gating, phone resolution, and `after()` dispatchers.
- `src/lib/whatsapp.ts` — Buyer-facing and seller-sharing `wa.me` link helpers.
- `src/app/api/webhooks/whatsapp/route.ts` — Meta webhook challenge verification and `X-Hub-Signature-256` verification.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `WHATSAPP_CLOUD_ENABLED` | Explicit `"true"` / `"false"` switch for Cloud API order alerts. When omitted, defaults to `PLATFORM_MODE` (`live` in production, `demo` in development). |
| `WHATSAPP_PHONE_NUMBER_ID` | Business phone number ID from Meta API Setup (not the phone number itself). |
| `WHATSAPP_ACCESS_TOKEN` | Permanent System User token (starts with `EAA...`) with `whatsapp_business_messaging` and `whatsapp_business_management`. |
| `WHATSAPP_WABA_ID` | Optional WhatsApp Business Account ID included in structured logs for traceability. |
| `WHATSAPP_API_VERSION` | Graph API version (defaults to `v22.0`). |
| `WHATSAPP_ORDER_TEMPLATE_NAME` | Template name (defaults to `store_new_order_alert`). |
| `WHATSAPP_ORDER_TEMPLATE_LANG` | Template language code (defaults to `en`). |
| `WHATSAPP_VERIFY_TOKEN` | Random string matching the Meta webhook configuration. |
| `WHATSAPP_APP_SECRET` | App secret used to verify `X-Hub-Signature-256` on inbound webhook POSTs. |
| `PLATFORM_MODE` | Global `demo` / `live` fallback when `WHATSAPP_CLOUD_ENABLED` is omitted. |

## 1. Create the Meta assets

1. Go to <https://developers.facebook.com/apps> and create an app.
2. Add the **WhatsApp** product to the app.
3. Create a **WhatsApp Business Account (WABA)** (or connect an existing one).
4. Add and verify the business phone number that sends order alerts.

## 2. Collect the credentials

In the Meta App Dashboard → **WhatsApp → API Setup** (and Business Settings → System Users):

- **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`
- **Access token** → `WHATSAPP_ACCESS_TOKEN` (System User token with `whatsapp_business_messaging` and `whatsapp_business_management`)
- **App secret** (App → App settings → Basic) → `WHATSAPP_APP_SECRET`

Set `WHATSAPP_CLOUD_ENABLED="true"` in `.env` and Vercel Production Environment Variables.

## 3. Configure the webhook

In **WhatsApp → Configuration → Webhook**:

- Callback URL: `https://<your-domain>/api/webhooks/whatsapp` (e.g. `https://sellexplore.shop/api/webhooks/whatsapp`)
- Verify token: the exact value of `WHATSAPP_VERIFY_TOKEN`
- Subscribe to the `messages` field.

The `GET` handler answers Meta's challenge when `hub.verify_token` matches `WHATSAPP_VERIFY_TOKEN`. Inbound `POST`s are HMAC-SHA256 verified against `WHATSAPP_APP_SECRET` via `X-Hub-Signature-256`.

## 4. Create the `store_new_order_alert` template

In **WABA → Message templates**, create the utility template matching `src/lib/whatsapp/cloud-order-alert.ts` (`store_new_order_alert`):

- **Category**: Utility
- **Name**: `store_new_order_alert`
- **Language**: English (`en`)
- **Header**: Text (`New Store Order`)
- **Body** (7 ordered parameters):
  ```text
  Hello {{1}}, a customer just placed a new order on your store.

  Order Reference: #{{2}}
  Order Total: {{3}}
  Payment Status: {{4}}
  Customer Details: {{5}}
  Ordered Items: {{6}}
  Delivery Address: {{7}}

  Open your SellExplore dashboard below to confirm availability and fulfill this order.
  ```
- **Button**: one dynamic URL button:
  ```text
  https://sellexplore.shop/dashboard/order/{{1}}
  ```
  (`{{1}}` receives `order.id`.)

The template must be **APPROVED** in Meta before Cloud API sends succeed.

## 5. Verify delivery & structured logs

1. Ensure `WHATSAPP_CLOUD_ENABLED="true"`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION="v22.0"`, `WHATSAPP_ORDER_TEMPLATE_NAME="store_new_order_alert"`, and `WHATSAPP_ORDER_TEMPLATE_LANG="en"` are configured.
2. Ensure the store has a valid phone number in **Store Details → Phone** or **Store Details → Social Links → WhatsApp**, and **Profile → Notifications → New orders** is not turned off.
3. Place a test order and check Vercel / server logs for structured JSON events:
   - `whatsapp_order_alert_sent` (`httpStatus: 200`, `messageId`)
   - `whatsapp_order_alert_skipped` (`whatsapp_cloud_disabled`, `missing_whatsapp_credentials`, `invalid_vendor_phone`, or `vendor_notifications_disabled`)
   - `whatsapp_order_alert_failed` / `whatsapp_order_alert_error` (`httpStatus`, `metaErrorCode`, `metaErrorMessage`)

## Troubleshooting

- `whatsapp_cloud_disabled` — `WHATSAPP_CLOUD_ENABLED` is `"false"` (or unset while `PLATFORM_MODE` is `"demo"`). Set `WHATSAPP_CLOUD_ENABLED="true"`.
- `missing_whatsapp_credentials` — `WHATSAPP_PHONE_NUMBER_ID` or `WHATSAPP_ACCESS_TOKEN` is empty.
- `invalid_vendor_phone` — store phone, `socialLinks.whatsapp`, and owner phone are all missing or malformed (must be 11-digit Nigerian local `080...` or 10–15 digit international E.164).
- `vendor_notifications_disabled` — seller explicitly saved **New orders** as OFF in **Profile → Notifications**.
- Meta error `132001` ("Template name does not exist in the translation") — verify `WHATSAPP_ORDER_TEMPLATE_NAME` (`store_new_order_alert`) and `WHATSAPP_ORDER_TEMPLATE_LANG` (`en`, or `en_US`/`en_GB` if created under that locale) match the approved Meta template.
- Meta error `#100` / `#131030` ("Recipient phone number not in allowed list") — add the recipient number in WABA test mode or move the Meta app to Live mode.

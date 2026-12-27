# Delhivery One on Firebase Spark

The storefront and admin site stay on Firebase Hosting. The shipping backend runs on a separate Cloudflare Worker. Firebase Spark cannot deploy Cloud Functions. The Worker uses HTTPS and the existing Realtime Database. Only the backend sends customer details to Delhivery. This integration covers one domestic parcel per order from a single warehouse.

## Activation

1. Confirm the Delhivery One developer portal supports domestic API manifestation, pickup requests and tracking for this account. Confirm the exact client name, warehouse name, pickup slot, COD approval and whether API shipments inherit the saved dimensions, weight, mode and tax profile. The dashboard and API may have different defaults. Check the current label response and webhook headers. Do not place a production order to test connectivity.
2. Deploy reviewed database rules before hosting with `firebase deploy --only database --project stickkerclub`. In Firebase Authentication create a dedicated password account using a private business-controlled address, a randomly generated password and a secured recovery mailbox. Set the Realtime Database string at `/shippingUid` to that account's UID through Firebase Console. Never grant this account manager access. Remove this field to revoke database access immediately. This identity can read orders and private payment metadata. Its credentials are sensitive.
3. Register the existing Firebase web app with App Check using reCAPTCHA Enterprise for `stickkerclub-admin.web.app`. The Worker enforces App Check at its own endpoint. Do not globally enable Firebase product enforcement without validating all clients including REST access. Confirm Enterprise quota and billing requirements before enabling. Use the web app ID from Firebase settings and an Identity Toolkit API key usable by the backend.
4. In this directory run `npm ci`, then `npx wrangler login` and `npx wrangler deploy` from a private terminal in the owner's Cloudflare account. The checked-in configuration disables shipping and COD. Use Cloudflare Workers Settings → Variables and Secrets to set **encrypted secrets**. Alternatively run `npx wrangler secret put NAME` once per secret and paste at the hidden prompt. Do not send values in chat, GitHub, Vite variables, URLs or logs. Disable request tracing and avoid logging REST subrequests because Firebase REST uses an auth query parameter.

| Worker secret | Value |
|---|---|
| SERVICE_EMAIL, SERVICE_PASSWORD | Dedicated backend login |
| FIREBASE_WEB_KEY, FIREBASE_APP_ID | Firebase web key and app ID |
| DELHIVERY_TOKEN | Production provider token, entered privately |
| DELHIVERY_WEBHOOK | Separate random 32-byte secret, hex encoded, for optional push |
| WAREHOUSE, CLIENT | Exact case-sensitive Delhivery names |
| PICKUP_IST | Pickup time as HH:mm in 24-hour Indian time |
| USE_CARRIER_DEFAULTS | Set to true only after confirming carrier API defaults |
| HSN, GSTIN | Business tax values as required for this account |
| PACK_GRAMS, ITEM_GRAMS, LENGTH_CM, WIDTH_CM, HEIGHT_CM, MAX_ITEMS, MODE | Required without defaults. Enter packing material weight, per-sticker weight, parcel dimensions, capacity and Surface or Express. Explicit mode also requires HSN. |

5. Set two **public** GitHub Actions repository variables, `VITE_SHIPPING_ORIGIN` (the Worker HTTPS origin ending in .workers.dev) and `VITE_APP_CHECK_SITE_KEY` (public reCAPTCHA Enterprise site key). After merge and review, use the existing manual Hosting workflow. Only use the trusted Worker URL because it receives admin identity tokens. Check existing admin access, report downloads and customer history. Without the variables the booking button stays disabled. Protected reports work independently after deploying rules and hosting.
6. Validate the current API contract with synthetic data in Delhivery's own test environment before activating. The included Worker targets production only. Verify the upstream token, serviceability flags, label format, package details, prepaid value, COD amount, pickup availability and slot policy. For optional push, ask Delhivery to send POST requests to the Worker path `/hook` with Authorization Bearer plus the separate webhook secret and the AWB in Shipment.AWB. If custom authorization is unsupported leave push disconnected. Scheduled tracking works independently.
7. Only after approval, change the Worker variables `SHIPPING_ENABLED` and, separately, `COD_ENABLED` to true in Cloudflare. A fresh CLI deployment restores the checked-in false values. Monitor the first genuine order through delivery and reconcile the bank credit. No real shipment is included in local tests.

## Operation and recovery

- Start Shipment is a live action. Verify UPI against the bank first. The service calculates the original order total and checks the private reference. COD includes the saved fee once. A delivery scan never creates a bank receipt. Use Confirm COD settlement only after bank reconciliation.
- Booking reserves the receipt before calling Delhivery. Cancellation requests and manual status overrides are blocked once reserved. Use the courier portal for post-booking exceptions. If a booking is stuck or under review, search Delhivery One by the exact order ID. A project administrator must reconcile the confirmed AWB, receipt and shippingIndex before resuming sync. Clear a reservation only after proving the carrier did not create a shipment. Do not blindly retry.
- Pickup runs every ten minutes for up to eight queued parcels, with two hours' lead time and Sunday skipped. A warehouse batch waits for pickup scans before another is scheduled. Confirm these assumptions with your warehouse. Public holidays and special slots require review. A missing pickup confirmation holds the queue. Inspect shippingPickup and shippingAudit privately and verify the actual pickup in Delhivery before correcting the affected receipt pickup flags and releasing the gate. Never recreate a shipment to retry pickup.
- Tracking checks up to six due parcels per ten-minute cycle. A valid push requests a fresh authenticated read. Unknown scans appear under review. Check free-tier CPU, subrequest, storage and download quotas as volume grows. A label is downloaded only from a validated Delhivery HTTPS host. If the account uses a different format, use the portal pending verification.
- To stop outbound requests, disable SHIPPING_ENABLED. This also stops scheduled sync. Rotate compromised secrets immediately and remove shippingUid if needed. Do not remove receipt locks during an incident.
- Excel reports are generated locally as XLSX inside an AES-256 ZIP. Save the generated password separately. Extract with a compatible utility such as 7-Zip or Keka. Extracted files are plaintext. The default mask covers named contact fields, tracking, UPI reference, notes and vendor. Other free text and order IDs can still identify people. Hosted export requests write metadata to reportAudit. Authorized managers already able to view data can still copy it. Old downloads and external workbooks are unchanged.

## Verification

Run `npm run check` from the repo root. Run `npm run test:rules` only against a disposable Realtime Database emulator on localhost port 9003. It resets the demo-sticker-club namespace. The suite exercises the restricted REST account, simultaneous starts, cancellation races, ambiguous failures, pickups, delivery, access and immutable export audit. From shipping run `npm ci`, `node --test access.test.js` and `npx wrangler deploy --dry-run`. All carrier calls in automated tests are simulated.

[Firebase plans](https://firebase.google.com/docs/functions/get-started) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Delhivery developer portal](https://one.delhivery.com/developer-portal)

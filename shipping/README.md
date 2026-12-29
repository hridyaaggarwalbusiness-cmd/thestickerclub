# Delhivery One on Firebase Spark

The storefront and admin site stay on Firebase Hosting. The shipping backend runs on a separate Cloudflare Worker. Firebase Spark cannot deploy Cloud Functions. The Worker uses HTTPS and the existing Realtime Database. Only the backend sends customer details to Delhivery. This integration covers one domestic parcel per order from a single warehouse.

## stickiverse orders

Only stickiverse is permitted. The [Delhivery B2C order API](https://one.delhivery.com/developer-portal/document/b2c/detail/order-creation) documents the case-sensitive pickup warehouse. It does not list a sales-channel selector, a separate SKU field or a Flyer enum. The owner selected the sole active channel. The deployed profile binds the account and warehouse from the manual order flow. This is an operator selection. Delhivery controls API attribution. Check the first real shipment in the dashboard for channel, seller and warehouse before dispatch. Recheck after any account or token changes.

New bookings use the saved STV order number as the Delhivery reference. Existing bookings retain their original reference. products_desc carries each saved sticker ID and size with its quantity. Decimal points become underscores as in checkout. The single parcel is a 50 g flyer measuring 20 × 15 × 1 cm. The Worker sends those numbers, seller_name Stickiverse and shipping_mode Surface on every booking. Flyer is recorded in the private audit. Only start a shipment when the packed parcel matches this profile. The optional plastic packaging flag is omitted because material is unspecified.

## Activation

1. Confirm the Delhivery One developer portal supports domestic API manifestation, pickup requests and tracking for this account. Confirm the exact client name, warehouse name, pickup slot, COD approval and any required tax information. The dashboard and API may have different defaults. Check the current label response and webhook headers. Do not place a production order to test connectivity.
2. Deploy reviewed database rules before hosting with `firebase deploy --only database --project stickkerclub`. The Worker generates its own dedicated random login using a private Cloudflare SQLite Durable Object. The password stays in the object. The account has no recovery mailbox and must never receive manager access. Only an administrator may set the database string at /shippingUid to the verified service UID. Remove that field immediately to revoke access. For rotation, retire the old account, provision a fresh identity, verify its UID and reauthorize it. Never automatically grant a newly created UID access.
3. App Check uses reCAPTCHA Enterprise for the admin domains. The public site key and app ID are pinned to this project in source. The Worker verifies Firebase ID tokens, App Check and manager grants. Keep global Firebase product enforcement unchanged until all clients, including REST, support it.
4. Cloudflare Workers Builds deploys from the shipping directory of codex/secure-delhivery. Keep that branch while the integration is connected to it. The checked-in production configuration enables both shipping and COD. An admin must press Start Shipment before a carrier booking can occur. Treat pushes to this branch as production deployments. The encrypted SEALED_ROUTE binding holds the owner-selected channel, client and warehouse. Its private decryption key stays in the existing Durable Object. Preserve its identity and storage when deploying. Never use the production credentials or object in a preview. Use Cloudflare Workers Settings → Variables and Secrets to set **encrypted secrets**. Alternatively run `npx wrangler secret put NAME` once per secret and paste at the hidden prompt. Do not send values in chat, GitHub, Vite variables, URLs or logs. Disable request tracing and avoid logging REST subrequests because Firebase REST uses an auth query parameter.

| Worker secret | Value |
|---|---|
| DELHIVERY_TOKEN | Production provider token, entered privately |
| DELHIVERY_WEBHOOK | Separate random 32-byte secret, hex encoded, for optional push |
| CONFIRMED_ROUTE | Optional legacy assertion of channel, warehouse and client. Must match the sealed deployment if present. |
| WAREHOUSE, CLIENT | Optional legacy overrides must match the sealed names exactly. The Worker also checks a SHA-256 fingerprint of the registered pickup label. A warehouse rename requires a reviewed update. This guard does not authenticate the carrier. |
| AUTO_PICKUP | Set to true only for confirmed carrier-managed pickup. This skips API pickup requests. Leave unset or false for API scheduling. |
| PICKUP_IST | 10:00 IST for the preferred 10 AM to 2 PM window. The API accepts a start time only. |
| PILOT_ORDER_ID | Optional restriction to an internal checkout ID. Omitted in normal production. |
| HSN, GSTIN | Business tax values as required for this account |
| MAX_ITEMS | Optional positive whole-number capacity limit for one packed flyer |
| MODE | Optional. Only Surface is permitted. The old carrier defaults, per-sticker weights and dimension switches have no effect. |

5. After merge and review, use the existing manual Hosting workflow. The approved Worker URL is pinned in src/firebase.js. Use Check Delhivery connection for a read-only prepaid PIN lookup. For a specific order, Check delivery PIN uses its saved destination and payment mode, even when booking is disabled. Only the PIN is sent for this query. Serviceability does not prove channel routing, wallet balance or COD approval. Check existing admin access, report downloads and customer history. The button is available on eligible confirmed or packing orders when shipping is enabled. Protected reports work independently after deploying rules and hosting.
6. For staging tests use synthetic data and separate staging credentials. The included Worker targets production only. Verify the upstream token, serviceability flags, label format, package details, prepaid value, COD amount, pickup availability and slot policy. For optional push, ask Delhivery to send POST requests to the Worker path `/hook` with Authorization Bearer plus the separate webhook secret and the AWB in Shipment.AWB. If custom authorization is unsupported leave push disconnected. Scheduled tracking works independently.
7. Both production switches are on. A deployment restores the checked-in variables, so update the configuration too when changing either switch. Monitor the first genuine order through delivery and reconcile the bank credit. No real shipment is included in local tests.

## Operation and recovery

- Start Shipment is a live action. Verify UPI against the bank first. The service calculates the original order total and checks the private reference. COD includes the saved fee once. A delivery scan never creates a bank receipt. Use Confirm COD settlement only after bank reconciliation.
- Booking reserves the receipt before calling Delhivery. Cancellation requests and manual status overrides are blocked once reserved. Use the courier portal for post-booking exceptions. If a booking is stuck or under review, search Delhivery One by the exact order ID. A project administrator must reconcile the confirmed AWB, receipt and shippingIndex before resuming sync. The booking holds both the receipt and shippingIndex/byOrder/<order ID>. Check the numeric waybill entry under shippingIndex too. Clear a reservation only after proving the carrier did not create a shipment. Preserve any existing binding to a different record. Do not blindly retry.
- Pickup runs every ten minutes for up to eight queued parcels, with two hours' lead time and Sunday skipped. A warehouse batch waits for pickup scans before another is scheduled. Confirm these assumptions with your warehouse. Public holidays and special slots require review. A missing pickup confirmation holds the queue. Inspect shippingPickup and shippingAudit privately and verify the actual pickup in Delhivery before correcting the affected receipt pickup flags and releasing the gate. Never recreate a shipment to retry pickup.
- Tracking checks up to six due parcels per ten-minute cycle. A valid push requests a fresh authenticated read. Unknown scans appear under review. Check free-tier CPU, subrequest, storage and download quotas as volume grows. A label is downloaded only from a validated Delhivery or S3 HTTPS host without forwarding authorization. If the account uses a different format, use the portal pending verification.
- To stop outbound requests, disable SHIPPING_ENABLED. This also stops scheduled sync. Rotate compromised secrets immediately and remove shippingUid if needed. Do not remove receipt locks during an incident.
- Excel reports are generated locally as XLSX inside an AES-256 ZIP. Save the generated password separately. Extract with a compatible utility such as 7-Zip or Keka. Extracted files are plaintext. The default mask covers named contact fields, tracking, UPI reference, notes and vendor. Other free text and order IDs can still identify people. Hosted export requests write metadata to reportAudit. Authorized managers already able to view data can still copy it. Old downloads and external workbooks are unchanged.

## Verification

Run `npm run check` from the repo root. Run `npm run test:rules` only against a disposable Realtime Database emulator on localhost port 9003. It resets the demo-sticker-club namespace. The suite exercises the restricted REST account, simultaneous starts, cancellation races, ambiguous failures, pickups, delivery, access and immutable export audit. From shipping run `npm ci`, `node --test access.test.js` and `npx wrangler deploy --dry-run`. All carrier calls in automated tests are simulated.

[Firebase plans](https://firebase.google.com/docs/functions/get-started) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Delhivery developer portal](https://one.delhivery.com/developer-portal)


## Release checks

Run `npm run check`, `npm run build:firebase` and `cd shipping && npm ci && node --test access.test.js`. Run `npm run test:rules` from the repository root with a local Firebase database emulator listening on 127.0.0.1 port 9003. The rules test replaces the local demo namespace. All carrier responses in these tests are simulated.

The Worker health endpoint is a configuration check. It doesn't confirm credentials, serviceability, wallet balance or account routing. For the first shipment, check the exact order ID in Delhivery One, channel, AWB, charges, amount due and label before handing over the parcel. Check pickup, both status views and bank reconciliation and verify COD settlement separately. An automatic pickup state records the configured account policy and doesn't imply a confirmed time slot.

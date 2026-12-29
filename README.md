# The Sticker Club

This repository contains The Sticker Club storefront, 24 starter sticker designs, and the store management tools.

The React storefront has a Firebase Hosting build and a separate Express/SQLite development server. Use Node.js 24 and npm. Run the commands from the project root.

## Delhivery One and protected Excel exports

See [shipping setup, tests and recovery](shipping/README.md). Shipping is off by default. Deploy the updated database rules before hosting, including for protected report exports.

## Run locally

```sh
npm ci
npm run check
npm start
```

Open http://localhost:3000. The same server hosts the API and frontend. Use `npm run dev` for local development with Vite. Use the dedicated Firebase workflow for the hosted store. Change `PORT` if necessary.

## Project layout

| Location | Purpose |
| --- | --- |
| `src/main.jsx`, `src/art.jsx`, `src/style.css`, `src/shop.css` | Storefront, account, checkout and management screens |
| `src/catalog.js`, `public/stickers/` | Catalog, shared prices, shipping rules and artwork |
| `server.js`, `db.js`, `manage.js` | API, local database and manager access |
| `tests/store.test.js` | Automated catalog and API tests |

Run `npm run check` before pushing changes. It runs the tests and builds the production site. The lockfile records the dependency versions used by `npm ci`.
Run `npm run test:storefront` after the build to exercise phone and desktop shopping in headless Chrome. Set `CHROME_PATH` if Chromium or Chrome is installed outside the standard Linux paths.

## Firebase production

The store is https://stickkerclub.web.app and its manager portal is https://stickkerclub-admin.web.app. It uses the Firebase project `stickkerclub`, the existing registered web application, and the Realtime Database in Singapore. Hosting provides browser configuration at `/__/firebase/init.json`. The production client in `src/firebase.js` uses Firebase directly. It does not contact the development server.

### Release on request

1. Merge reviewed changes into `main` and check the Store checks result.
2. Open GitHub Actions → Deploy Firebase Hosting → Run workflow on `main`, or run `gh workflow run deploy.yml --ref main`. Normal pushes run checks without publishing.
3. Verify the workflow and both live homepages. Firebase Hosting release history lists the corresponding Git commit.

The workflow runs the store tests, builds both sites with `npm run build:firebase` and deploys their separate document roots via Firebase Hosting. Google Workload Identity Federation restricts short-lived Hosting access to this repository's manual workflow on main. Do not add account tokens or private keys to GitHub. The Hosting identity cannot modify database rules or grant manager rights. When rules change, apply the tested rules from the approved GitHub commit using project owner access before releasing the clients.

### Order history

The hosted storefront offers Google sign-in or guest browsing. Skip for now lasts for the current tab. Checkout, order history, tracking and support messages require sign-in. Keep the Google provider enabled and the shop domain authorized. The public web OAuth client ID in `src/CustomerGate.jsx` is used for One Tap. Firebase popup sign-in works independently of One Tap. Browser persistence restores the session until sign-out, revocation or loss of site data. A new browser may require consent or account selection.

**Your orders** at `#/orders` follows the Firebase UID. Upgrading a guest to a new Google account keeps its UID. Signing into an existing account uses its own history. Never merge orders by checkout email. Manual tracking requires the original account, order number and checkout email.

The Express development server uses a private HTTP-only session cookie and a guest-to-order mapping. Run `npm run test:history` after `npm run check` to test browser restarts, profile isolation, account sign-in and manual tracking.

### Data and access

- The shop takes cash-on-delivery orders and optional manual UPI payments. Orders, shipping details, support messages and catalog validation data are in Realtime Database. Cart and wishlist stay in the browser. Keep order numbers private. Receipts use a random order number and the checkout email to locate a non-personal tracking record. Guests cannot list other customers’ orders, read shipping addresses, view support messages, or advance fulfillment.
- Database rules in `database.rules.json` validate the submitted variants, quantities, address fields, timestamps and status transitions. The manager view recalculates prices from validated line items. The original 72 entries in `variants` are the fallback for untouched designs. The manager portal saves overrides in `shop/stickers`. Delivery and coupon terms are validated and saved with each new order. Regenerate `database.rules.json` with `node scripts/rules.mjs` after editing the generator. Deploy reviewed rules separately as project owner with `firebase deploy --only database --project stickkerclub`.
- Firebase Authentication email/password is used on the separate admin site. The Firebase project owner's verified email is recorded in the private `ownerEmail` field. Use the same email and password on the admin site. For first use, register with that address on the admin site, select Verify email, follow the link, then sign out and back in. The store and admin site have separate browser sessions. To invite a manager, a Firebase administrator can store the exact email as a string at `managers/{Firebase Auth UID}`. This requires a matching UID, address and verified email token. After verification, sign out and back in. Boolean true remains supported for existing direct UID grants. Delete the grant to revoke access.
- New orders require a Google-authenticated Firebase session. Monitor the database, enforce appropriate anti-abuse controls for your traffic, and verify contact details before dispatch. No automated shipping service or card payments are enabled in the hosted build.

## Manual UPI payments

1. In **Payments**, upload a clear static INR QR with a white border and an editable amount. The browser checks for a standard `upi://pay` code. Enter the name shown by the receiving bank. Scan the preview with a separate UPI app to verify the real recipient before enabling checkout. Anyone can see the published QR and recipient name.
2. Customers select **Pay by UPI**, send the exact total through their UPI app, attach a successful payment screenshot and place the order. The store has no gateway or automatic confirmation. If settings or prices change after payment, contact the customer and reconcile their bank reference before accepting another payment.
3. Open the review queue under **Payments**. Check the bank account independently. Compare the recipient, amount, date and reference with the screenshot. Enter the amount actually received and 12-digit UPI reference from the bank. Verification records a unique reference, manager UID and timestamp and moves the order to Confirmed. Only verified orders count toward booked and collected revenue.
4. **Flag payment issue** keeps fulfillment on hold and shows the customer instructions to contact support. The same order can be verified later. Do not ask customers to pay twice. Cancellation never moves funds.

Proof images are stored separately in Realtime Database under `proofs/{orderKey}`. Manager-only reads happen when opening an order. The order and proof are written atomically. Screenshots have no automatic expiry. Monitor Firebase storage and adopt a retention policy for your business. Browser tests use simulated payments only.

## Expenses and cash profit

Open **Expenses** to add a paid business cost in INR. The date starts at today in India and can be backdated. Enter the expense name and amount, then optionally choose a category, vendor and notes. Enter actual costs such as printing, packaging and courier fees. Orders start with ₹40 shipping below ₹150 and free shipping from ₹150, based on the sticker subtotal before discounts. The COD convenience fee does not affect eligibility. Change the threshold, customer charge and store cost under Shipping.

Each confirmed free-delivery order automatically contributes one Shipping expense dated to the order in India. The store cost defaults to ₹40. Set the store cost to zero to disable new automatic entries. The receipt stores the rates at checkout. The ledger derives its initial entry from that receipt even when the dashboard is closed. Manager edits are saved by order key and replace the amount in totals. Pending UPI payments are omitted until verified. Cancelled orders stay visible under Voided. Orders made before this feature have no automatic cost. Record any courier charge on customer-paid shipments manually.

The date filter applies to the whole report. Search, category and entry status only filter the ledger and its Excel export. Open a row to edit it or void it. Voided expenses are excluded until restored. Each change creates a manager-only version with the time and manager ID. A stale editor must reopen the expense before saving.

Cash profit equals receipts less historical adjustments and active expenses in the selected period. COD is counted when recorded as collected and UPI when verified. Old adjustments stay dated to their original entry. The cash view uses recorded payments and costs, so totals depend on accurate entry and can differ from order-date sales. Use Export P&L for the selected period and Export Excel for ledger details.

Sales are final except where required by law. Return and refund actions are unavailable. Pre-dispatch cancellation requests remain separate and do not move funds.

## Admin workflow

Open the manager portal at its root URL and sign in with a verified manager account. The **Live** indicator appears after the catalog and order data arrive. Publishing a sticker as **Live**, changing prices, or saving delivery or coupon settings updates connected storefronts automatically. New orders update the open dashboard, order queue and tab count. If the connection drops, wait for **Live** to return before editing. The temporary `?preview` workspace uses sample data and cannot publish changes or receive customer orders.

- **Orders** receives new orders in real time on Firebase. Search by customer, phone, order number, sticker, courier reference or coupon. Filter by date, stage and payment. Open a record for the itemised receipt, tracking details, private notes, time-stamped history and cancellations. Hosted orders show permanent sequential references starting at STV-000001. The Worker numbers existing orders oldest first and preserves the original checkout ID for old links, prior shipments and offline fallback. New Delhivery bookings use the STV number. Once the parcel is ready, select **Start Shipment** on an eligible order. Delhivery supplies the tracking number (AWB), and the Worker updates both order views. The hosted store has no courier entry or manual shipping status controls.
- **View receipt** opens the same order receipt in order confirmation, history, tracking and admin order details. The saved order number, original item lines and purchase terms are the permanent receipt record. **Print / Save PDF** uses the browser print dialog. Keep downloaded files private. Order receipts document what was ordered and do not certify payment or GST.
- **Cancellation requests** appear in a live banner and the Orders filter. A customer can request once while an order is Confirmed or Packing. Stop packing and hold dispatch during review. Approval records the cancellation and removes the order from booked value. Declining keeps the original status and resumes fulfillment. The request and decision are timestamped. A database hold cannot stop a courier pickup outside the app.
- **Reports** groups orders by placement date in India time. Order value includes shipping after discounts and excludes cancellations and unverified payments. Collection records reflect money received outside the app. No funds move. Verify existing deliveries against your COD settlements before recording payments. Excel reports download in an encrypted ZIP. Contact and payment references are masked by default. Keep extracted files private.
- **Stickers** uses a unique numeric model number for each published design. Existing design numbers carry over. Search by number, #27 or Model #27. Receipts keep the number saved at checkout. The editor supports manager uploads, edits, per-design sizes, prices and availability. New listings start with a single price and no size. Select **Add size** to enter centimetres, prices and a default. Remove the final size to keep just its price. Removing a size stops future purchases of it and leaves prior receipts intact. Live listings are orderable. Hidden, sold out and deleted listings are unlisted. Restore a deleted design from the Deleted filter. For print-to-order stock there is no quantity decrement. Uploaded WebP previews are compressed in the browser and saved separately in Realtime Database. Old image versions are retained for historical orders. Keep original print files separately. Listing metadata, images and coupon definitions are public so avoid confidential material. Monitor database usage on the free plan.
- **Manage categories** in Stickers lets managers create, rename, hide and restore categories. Assign them from the sticker editor. The store uses stable category IDs so renaming a category preserves its assignments.
- **Coupons** supports a percentage or rupee discount, minimum subtotal and optional inclusive expiry day in India. Disable codes to retire them. **Shipping** manages the standard rate, free shipping threshold, estimated delivery range and featured coupon across the shop. Historical totals use the terms at purchase.
- **Customers** groups buyers by checkout email. **Inbox** handles open and resolved contact requests. Reply opens the device email client.
- Local development uses `/admin.html`. A single Express process sends change notifications to local browsers using server-sent events. After a local build, run `npm run test:admin` to test an open storefront and a separate manager session without reloading either page. For database rules, run the Firebase Realtime Database emulator on loopback port 9003 and execute `npm run test:rules`. It seeds only the local demo namespace. Expected permission denials are part of the test.

## Local Express store operations

1. Register your own account through the account icon before allowing public registrations. Confirm you can log in to the account.
2. In the server terminal, substitute that exact email in `npm run manage -- grant owner@example.com`. Grant access only to accounts you control. There are no default manager credentials.
3. Refresh the shop and open Account → Store management. Search orders and view shipping details. Advance an order through Packing, Shipped and Delivered. Only mark a shipment when its real-world status changes. Customers see the updated status under Track Order. Inbox holds contact requests. Respond using your business email client.
4. Use `npm run manage -- revoke owner@example.com` to remove manager privileges.

Guest tracking requires both the order ID and the checkout email. Accounts show purchases placed while signed in. Cart and favorites are local to the browser. Orders are stored in `data/store.sqlite` unless `STORE_DB` points elsewhere. Use persistent storage with backups and protect it as customer data. This app is designed for one Node server. Do not deploy the data directory as static files.

## Local Express payment integration

Cash on delivery is enabled. To add Stripe Checkout, provide all three environment variables through your host's secret manager and restart the backend.

- `STRIPE_SECRET_KEY` for the store's Stripe account
- `STRIPE_WEBHOOK_SECRET` for the webhook endpoint
- `STORE_URL` with your public HTTPS origin and no trailing slash

Register `/api/stripe/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Use test keys first, verify INR settlement and check that your merchant account supports the intended payment methods. Stripe hosts payment entry. The backend checks the payment status and amount. No live payment was run during development.

## Customize before launch

- Manage designs, names, categories and INR pricing from Stickers. Preserve bundled IDs and assets so legacy receipts stay readable.
- Review artwork and trademark rights, especially the sneaker design. Obtain production print proofs. The WebP illustrations are storefront assets.
- Update the sample store terms, product claims, delivery estimates, pricing, tax treatment, ₹40 shipping, free shipping threshold of ₹150, and STICK15 promotion for your business. Storefront copy is in `src/main.jsx` and `src/art.jsx`. Rebuild and restart after changes.
- Fulfillment and support are manual. There is no carrier integration, transactional email provider, password recovery email, automated tax service or automated refunds.
- Use HTTPS. Set `PROXY_HOPS` only to the known number of trusted reverse proxy hops. Review session settings, user data retention, manager permissions and rate limits for the deployment. Set up monitoring and backups.
- The automated tests use a separate database inside `work/`. They cover price calculations, tampered inputs, checkout, duplicate submissions, manager permissions and order status changes.

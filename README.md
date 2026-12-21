# The Sticker Club

This repository contains The Sticker Club storefront, 24 sticker designs, and the store management tools.

The React storefront has a Firebase Hosting build and a separate Express/SQLite development server. Use Node.js 24 and npm. Run the commands from the project root.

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

The live site is https://stickkerclub.web.app. It uses the Firebase project `stickkerclub`, the existing registered web application, and the Realtime Database in Singapore. Hosting provides browser configuration at `/__/firebase/init.json`. The production client in `src/firebase.js` uses Firebase directly. It does not contact the development server.

### Release on request

1. Merge reviewed changes into `main` and check the Store checks result.
2. Open GitHub Actions → Deploy Firebase Hosting → Run workflow on `main`, or run `gh workflow run deploy.yml --ref main`. Normal pushes run checks without publishing.
3. Verify the run and the live homepage. Firebase Hosting release history lists the corresponding Git commit.

The workflow runs the store tests, builds the Firebase version with `npm run build:firebase` and deploys Hosting only. Google Workload Identity Federation restricts short-lived Hosting access to this repository's manual workflow on main. Do not add account tokens or private keys to GitHub. Security rules, prices and manager grants require separate owner authorization and are excluded from the Hosting identity.

### Data and access

- The shop takes cash-on-delivery orders. Orders, shipping details, support messages and catalog validation data are in Realtime Database. Cart and wishlist stay in the browser. Keep order numbers private. Receipts use a random order number and the checkout email to locate a non-personal tracking record. Guest access cannot list orders, read shipping addresses, view support messages, or advance fulfillment.
- Database rules in `database.rules.json` validate the submitted variants, quantities, address fields, timestamps and status transitions. The manager view recalculates prices from validated line items. Keep `variants/{id}-{size}` in sync with `src/catalog.js` before releasing price changes. Deploy reviewed rules separately as project owner with `firebase deploy --only database --project stickkerclub`.
- Firebase Authentication email/password is required for store accounts. The Firebase project owner's verified email is recorded in the private `ownerEmail` field. Register in the store with that email, verify it using the account menu, and sign in again for Store management. Only a Firebase administrator may grant additional managers by setting `managers/{Firebase Auth UID}` to true. Delete the grant to revoke access. Never grant access based on an unverified email.
- Guest orders and messages require an anonymous Firebase Auth session. Monitor the database, enforce appropriate anti-abuse controls for your traffic, and verify contact details before dispatch. No automated shipping service or card payments are enabled in the hosted build.

## Local Express store operations

1. Register your own account through the account icon before allowing public registrations. Confirm you can log in to the account.
2. In the server terminal, substitute that exact email in `npm run manage -- grant owner@example.com`. Grant access only to accounts you control. There are no default manager credentials.
3. Refresh the shop and open Account → Store management. Search orders and view shipping details. Advance an order through Packing, Shipped and Delivered. Only mark a shipment when its real-world status changes. Customers see the updated status under Track Order. The Messages tab holds contact requests. Respond using your business email client.
4. Use `npm run manage -- revoke owner@example.com` to remove manager privileges.

Guest tracking requires both the order ID and the checkout email. Accounts show purchases placed while signed in. Cart and favorites are local to the browser. Orders are stored in `data/store.sqlite` unless `STORE_DB` points elsewhere. Use persistent storage with backups and protect it as customer data. This app is designed for one Node server. Do not deploy the data directory as static files.

## Local Express payment integration

Cash on delivery is enabled. To add Stripe Checkout, provide all three environment variables through your host's secret manager and restart the backend.

- `STRIPE_SECRET_KEY` for the store's Stripe account
- `STRIPE_WEBHOOK_SECRET` for the webhook endpoint
- `STORE_URL` with your public HTTPS origin and no trailing slash

Register `/api/stripe/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Use test keys first, verify INR settlement and check that your merchant account supports the intended payment methods. Stripe hosts payment entry. The backend checks the payment status and amount. Manage refunds through Stripe. No live payment was run during development.

## Customize before launch

- Edit designs, display names, tags and INR pricing in `src/catalog.js`. The artwork lives in `public/stickers`. Preserve existing product IDs for historical orders. Products are treated as printed to order, without finite inventory. The bestseller order is curated.
- Review artwork and trademark rights, especially the sneaker design. Obtain production print proofs. The WebP illustrations are storefront assets.
- Update the sample store terms, product claims, delivery estimates, pricing, tax treatment, ₹49 shipping, free shipping threshold of ₹499, and STICK15 promotion for your business. Storefront copy is in `src/main.jsx` and `src/art.jsx`. Rebuild and restart after changes.
- Fulfillment and support are manual. There is no carrier integration, transactional email provider, password recovery email, automated tax service or automated refunds.
- Use HTTPS. Set `PROXY_HOPS` only to the known number of trusted reverse proxy hops. Review session settings, user data retention, manager permissions and rate limits for the deployment. Set up monitoring and backups.
- The automated tests use a separate database inside `work/`. They cover price calculations, tampered inputs, checkout, duplicate submissions, manager permissions and order status changes.

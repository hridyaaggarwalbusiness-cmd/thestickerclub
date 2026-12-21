# The Sticker Club

This repository contains the Stickerly storefront, 24 sticker designs, and the store management tools.

The React frontend uses Vite. Express serves the built site and the API, and SQLite stores the shop data. Use Node.js 24 and npm. Run the commands from the project root.

## Run

```sh
npm ci
npm run check
npm start
```

Open http://localhost:3000. The same server hosts the API and frontend. Use `npm run dev` for local development with Vite. Use the production build for deployment. Change `PORT` if necessary.

## Project layout

| Location | Purpose |
| --- | --- |
| `src/main.jsx`, `src/art.jsx`, `src/style.css` | Storefront, account, checkout and management screens |
| `src/catalog.js`, `public/stickers/` | Catalog, shared prices, shipping rules and artwork |
| `server.js`, `db.js`, `manage.js` | API, local database and manager access |
| `tests/store.test.js` | Automated catalog and API tests |

Run `npm run check` before pushing changes. It runs the tests and builds the production site. The lockfile records the dependency versions used by `npm ci`.

## Firebase deployment status

Firebase has not been connected. The app works locally without cloud credentials. A static hosting build in `dist/` still needs the server behind `/api` for accounts, checkout, tracking, and management. Before switching production traffic to Firebase, connect those routes to a persistent database and verify access rules and order flows. Keep service keys out of Git and the frontend bundle.

## Store operations

1. Register your own account through the account icon before allowing public registrations. Confirm you can log in to the account.
2. In the server terminal, substitute that exact email in `npm run manage -- grant owner@example.com`. Grant access only to accounts you control. There are no default manager credentials.
3. Refresh the shop and open Account → Store management. Search orders and view shipping details. Advance an order through Packing, Shipped and Delivered. Only mark a shipment when its real-world status changes. Customers see the updated status under Track Order. The Messages tab holds contact requests. Respond using your business email client.
4. Use `npm run manage -- revoke owner@example.com` to remove manager privileges.

Guest tracking requires both the order ID and the checkout email. Accounts show purchases placed while signed in. Cart and favorites are local to the browser. Orders are stored in `data/store.sqlite` unless `STORE_DB` points elsewhere. Use persistent storage with backups and protect it as customer data. This app is designed for one Node server. Do not deploy the data directory as static files.

## Payments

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

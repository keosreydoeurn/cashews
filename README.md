# KROYA CASHEW

A responsive Cambodian cashew storefront with a React/Vite client and an Express API backed by local SQLite or Turso (libSQL).

## Run locally

Requirements: Node.js 20 or newer and npm.

```powershell
npm install
Copy-Item server\.env.example server\.env
# Set a private JWT_SECRET and a new ADMIN_PASSWORD in server\.env before use.
npm run dev
```

The storefront runs at <http://localhost:5173> and the API at <http://localhost:4000/api>. Without Turso credentials, the API uses `server/data/kroya.sqlite`. When both `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set, it uses that Turso database instead. The schema and sample catalog are initialized on API startup.

On first startup, the admin account is created using `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`. There is no default admin password; configure a unique password before initializing a new database or deploying the app.

## Implemented

- Product catalog with search, category and currency-aware price filters, sorting, variants/package sizes, availability and stock counts.
- Customer registration and login with hashed passwords and signed JWT sessions.
- Public browsing for guests, with a persistent shopping bag; signing in or creating an account is required to place an order. The Orders link appears in the storefront navigation after customer sign-in.
- Package-specific Buy Now, authenticated Cambodia checkout, a dedicated customer Orders page, and SQLite-backed stock reservations and order fulfillment.
- Discount-code validation and checkout totals recalculated by the API. Demo codes: `WELCOME10` and `PANTRY5`; administrators can add, pause and configure more codes.
- Customer profile editing and saved shipping addresses.
- Customer order tracking by order status and a manually entered carrier tracking number.
- Product reviews, plus a contact form stored for admin follow-up.
- Admin sales dashboard with daily, weekly, monthly and yearly summaries, best sellers and low-stock alerts.
- Admin workspace with a left-side section menu, a storefront link, and an admin profile/sign-out panel. When an admin previews the storefront, the account control returns to the admin workspace.
- Product and category administration, multiple local product-image uploads, package pricing and discounts, publishing controls, and archive/delete actions.
- Inventory batches with expiry dates, incoming stock, adjustments, damage/write-off records, stock history and low-stock thresholds. Checkout reserves stock; confirming an order deducts it, while cancellation releases the reservation.
- Order fulfillment with status history, payment details, delivery staff and tracking fields, printable invoices, customer profiles and access suspension.
- Manual payment verification, private authenticated receipt uploads, payment history and refund records. Actual provider refunds must still be processed separately.
- Delivery zone and method management, including activation controls, fee and free-shipping thresholds, and manual-quote-only zones.
- Discount campaigns, homepage banners, wholesale inquiries, contact messages and newsletter subscriber administration.
- CSV exports for the supported sales, orders, products, inventory and customer reports.
- Wholesale inquiry and newsletter forms backed by SQLite.
- English/Khmer language selection for shared navigation and USD/KHR display selection (KHR uses the MVP display rate of 4,100៛ per USD).
- Responsive storefront, dedicated product categories, About, Wholesale, Journal and Contact pages.
- Locally bundled cashew photographs are used across product cards and page sections; no remote image requests are needed at runtime.

## Integration boundaries

- Checkout currently accepts **cash on delivery only** and only allows Cambodia delivery addresses. KHQR/Bakong, bank transfer, card and PayPal flows are not enabled. Payment receipt storage and manual review do not process or verify money automatically.
- Cambodia delivery fees are admin-configurable. International zones can be marked manual-quote-only; live carrier rates, labels, delivery events and automatic international shipping require a shipping integration.
- Order status, payment verification and refunds are manual admin workflows. The dashboard records refunds but does not contact a payment provider or send money.
- Product and payment receipt images are stored locally. Payment receipts are served only through an authenticated admin endpoint; production deployments should use protected persistent storage and backups.
- Reviews are authenticated but are not moderated or restricted to verified purchases. Demo discount codes are seeded for development.
- The displayed KHR conversion rate is an MVP value, not an automatically refreshed exchange rate. Khmer translation is limited to shared navigation.
- Social links are placeholders and must be replaced with the brand's verified profiles.
- Product imagery uses locally bundled photographs sourced from Pexels and licensed for use under the Pexels License (attribution is appreciated but not required). These are representative stock photos, not verified photographs of KROYA products, Cambodian farms or suppliers; replace them with brand-owned imagery when available.
- Blog publishing, exchange-rate administration, Excel exports, live payment/shipping integrations and full Khmer translation are not yet implemented.

## API areas

- `/api/auth` — registration, login, profile and saved-address management
- `/api/products` — catalog, package prices, reviews and admin product management
- `/api/orders` — coupon validation, checkout, customer history/tracking and admin order management
- `/api/admin` — dashboard and CSV reports, product categories, customers, inventory batches/history, payment verification and private receipt access, shipping zones/methods, marketing, contact messages, wholesale inquiries and newsletter subscribers
- `/api/wholesale/inquiries` — wholesale quote requests
- `/api/misc` — contact messages and newsletter signup

For deployment, set `NODE_ENV=production`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLIENT_ORIGIN`, `TURSO_DATABASE_URL`, and `TURSO_AUTH_TOKEN`. Keep the token in your host's secret environment settings. Without Turso credentials, `DATABASE_PATH` can select a persistent local SQLite file. Use HTTPS and a managed backup strategy.

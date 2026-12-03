# Pharmacy storefront — early foundation

This is an **incomplete prototype, not production-ready**. It provides a responsive storefront, customer order submission with payment screenshots, order tracking, contact messages, admin review, batch inventory, configurable VAT pricing, quick sales, returns and basic reports.

## Run locally

1. Install Node.js 24 or later and run `npm install`.
2. Run `npm run dev`, then open `http://localhost:3000`. Without MongoDB configuration the storefront shows clearly labeled sample data; admin login and sales require MongoDB.
3. For a database-backed demo, configure the database environment values. Use a MongoDB Atlas replica set or sharded cluster: quick sales and order approval require transactions. Set `APP_URL` to the exact browser origin.
4. Generate `SESSION_SECRET` using a cryptographically secure random generator (at least 32 bytes); run `npm run admin:setup` to enter an admin password locally and store only its bcrypt hash in MongoDB. The password prompt is visible in the terminal. If a local setup generated `.env.initial-admin`, retrieve the initial password there and delete that file after storing it securely. Never deploy this file.
5. In a new, empty demo tenant only, set `SEED_DEMO_DATA=true`, run `npm run seed`, then remove the setting. The sample products and prices are fictitious and must not be used as a real pharmacy catalog.
6. Visit `/admin` to sign in. Add catalog products and actual stock batches through **Catalog**. Vercel deployments need the environment variables in project settings, an `APP_URL` matching the deployment's public origin, and a separate database and database credentials for each pharmacy.
7. Configure the public CBE and Telebirr details in **Manage accounts** on the admin dashboard. Delivery fees are optional per product and apply per unit only for delivery. Customers pay outside the app; administrators must manually verify screenshots.

## Design and isolation

Next.js/TypeScript serves the storefront and admin; MongoDB stores catalog and sales data; GSAP powers motion. Each pharmacy is intended to have a separate deployment, database, database credentials, tenant ID, and secrets. Database operations additionally filter on `tenantId`. A quick sale allocates earliest-expiring unexpired batches and writes the sale and inventory movement in one MongoDB transaction. Batch expiry is interpreted as the end of the selected date in Addis Ababa. Legacy products' unbatched stock is not sellable; enter actual batch numbers, quantities and expiry dates before selling them. Never use demo batches as real stock.

Prices are stored as integer Ethiopian cents. The pharmacy can choose whether entered OTC prices include 15% VAT or have VAT added; the storefront shows the resulting price. VAT is rounded per unit and prescription items are treated as exempt. Confirm tax classification, rates and receipt requirements with a qualified local professional before use; they are not configurable beyond the price mode. Quick sales of prescription items remain disabled.

Returns reference the original batch-tracked sale and may be restocked only with an explicit eligibility confirmation and while all affected batches remain unexpired. Recording a return does not transfer money. Reports group gross sales and recorded refunds by transaction date in Africa/Addis_Ababa time. Daily, weekly and monthly reports cover the last 30, 84 and 365 days respectively; their earliest periods can be partial.

New orders remain pending without reserving stock. Approval atomically allocates stock and records sales; it can fail if stock has been sold in the meantime. Delivery fees are included in revenue on approval but are not automatically refunded by product returns. Existing reserved orders retain their earlier reservation; declining one releases it. Order tracking uses a private code shown on the confirmation page: customers should save it and not share it. The storefront polls stock every 30 seconds and on focus; it is not a real-time subscription. The external hero photo is loaded from Unsplash.

## Before any real use

Customer accounts, private prescription upload and pharmacist review, receipts, and comprehensive historical reports are **not implemented**. Returns can currently be recorded only for the 100 most recent sales. The login is a preliminary single-admin mechanism and needs a security review, stronger operational controls, and a production authentication strategy. Contact messages and screenshots are stored in MongoDB; appropriate access controls, rate limiting, retention, privacy, and regulatory safeguards must be implemented and reviewed before collecting real customer or health information. Do not use this prototype to dispense medicines or handle real patient data.

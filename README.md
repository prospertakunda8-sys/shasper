# SHASPER

SHASPER is a Zimbabwe-focused electronics storefront for source-on-demand reservations. The project runs on Next.js, React, TypeScript and PostgreSQL. Local demonstration mode uses an embedded PostgreSQL engine and generated catalog imagery. Supabase supplies hosted PostgreSQL, authentication and optional private object storage in a connected installation.

## Start on Windows

1. Install Node.js 22 or later.
2. Double-click **START_SHASPER.bat**. The script installs dependencies, creates a private local configuration on first launch, and opens the storefront.
3. Open the **Administrator** URL printed by the launcher and use the generated `SHASPER_ADMIN_PASSWORD` from the `.env.local` in that same folder. The launcher uses port 3000 when available, picks the next free port through 3010 when needed, and reopens this copy if you start it twice.
4. Press **Ctrl+C** in the server window to stop it. Run the batch file again to restart with the same database and keys.

The demonstration catalog is created once in `.data/store`. Demonstration orders accept test references only. Do not send money for a demonstration order. Use Products → Archive all demo products to remove the seed listings from the storefront. To start a separate demo database, set `SHASPER_DATA_DIR` to a new directory before launching.

Double-click **OPEN_SHASPER_ADMIN.bat** to open the dashboard from this Windows PC using a one-time sign-in. The regular password remains available as a fallback. Use **Storefront** to publish homepage banners, the announcement and homepage text. Use **Comments** to approve, hide or reply to comments on the homepage and on products.

## Workflows

- Customers can search the catalog, choose product variants, save products, apply discounts and check out as guests. Server-supplied quotes show the required refundable deposit and the balance.
- Checkout stores an immutable order price snapshot before showing EcoCash instructions. Save the private tracking link when it appears.
- A payment claim enters manual review. The owner checks the actual receiving account, compares USD and the exact amount, and records the decision.
- After verification, the owner can move through sourcing, schedule delivery, generate a WhatsApp draft, record the balance and complete the sale.
- Eligible reservations can be cancelled or submitted for refund. The owner records the verified outbound reference after actually transferring the refund.
- Product listings, categories, suppliers, owner configuration, business expenses, notification logs and CSV exports are available under `/admin`.

## Development checks

Run `npm ci`, then `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and `npm run test:e2e`. The browser tests run the production build against a fresh local database. Install Chromium with `npx playwright install chromium` if Chrome is unavailable, or set `SHASPER_CHROME_PATH` to an installed Chromium executable.

Start with the [SHASPER 3.0 setup guide](docs/shasper-3-production.md) for manual EcoCash USD, owner password recovery, newsletters and hosting. The [Supabase, Telegram and WhatsApp walkthrough](docs/production-setup.md) covers the shared production infrastructure. The [verification and security review](docs/shasper-3-verification.md) records the latest checks. View the [browser screenshot index](screenshots-v3/README.md) and [campaign artwork notes](docs/artwork-v3.md) for the design review.

Use [free staging and customer updates](docs/free-staging-and-order-updates.md) for the Render and Supabase test setup, checkout email or SMS, and the real payment release checks.

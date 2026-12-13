# SHASPER 3.0 verification and security review

Reviewed on 12 December 2026. The demonstration uses the optimized Next.js build and embedded PostgreSQL. Hosted services and real payments remain off. The preceding [security review](security-audit.md) records the findings from the original reservation and refund implementation.

## Reservation and payment

- The customer sees the refundable deposit, total, delivery fee and remaining balance. Payment requires a deliberate customer submission of an EcoCash reference. Receipts are optional. SHASPER never collects a PIN.
- The production release gate requires an HTTPS origin, secure cookies, a hosted database, a deployment flag, an owner switch and separate account, policy and payment/refund approvals. A recipient or instructions change clears those approvals. New orders snapshot their original recipient and price details.
- Only an authorized administrator can record a payment decision. Confirmation requires the actual USD amount and an explicit acknowledgment that the incoming transaction was checked. The database locks the order and enforces unique references and one credit. Sourcing follows verification. Customer tracking updates from recorded order state, and verification queues its own email.
- The refund workflow requires a pending eligible refund, the exact outgoing USD amount and a distinct transfer reference. The owner initiates and checks the real refund in EcoCash and records it in SHASPER. Orders with a collected balance use the support workflow for returns and reconciliation.
- Delivery-fee changes require separate acceptance via the customer's private tracking page. A proposal keeps the previous amount and balance in force until the customer approves it. The proposed window and price take effect together.

## Authorization and privacy

- The owner signs in on either loopback alias in demo mode. The hosted app restricts mutations to the configured origin. Owner settings and marketing require the owner role. The server verifies roles independently of what appears in the interface.
- Private receipts are served to an authenticated administrator and use a private storage bucket when hosted. Tracking uses a high-entropy link, hides the full address and sends `no-store` and `no-referrer` headers. Payment reference messages in Telegram link to owner sign-in and avoid transmitting receipt files.
- Newsletter confirmation tokens expire and are stored as hashes. A confirmed address can unsubscribe through a signed opaque link. History from the prior signup form stays unverified. Campaigns require owner approval and an active consent record. Subscriber export and preview endpoints are private.
- Resend acceptance and mailbox delivery have separate states. Signed webhook events update delivery, failure, bounce and suppression results. The email dispatch worker uses limited retries and stable provider idempotency keys. When the provider window expires, an ambiguous send goes to owner review.

## Existing data

After restarting the preview with its original database, the demonstration product still showed $66.99. Order `SHP-2026-000001` kept its original $56.99 balance and scheduled delivery. Chrome verified the owner deep link and guest tracking at 390 px. The full street address appeared only in the protected order view.

## Test results

- The optimized app compiled and passed TypeScript validation. All 12 unit and database tests and all 8 Chromium browser tests passed. The production dependency audit reported zero known vulnerabilities.
- A catalog tab already open in the same browser displayed the freshly published product. The checkout test verified clipboard amounts, reference submission, receipt protection, duplicate references, the exact-amount requirement, the deposit email preview, sourcing, buyer approval of a changed delivery fee, delivery scheduling, collection of the outstanding balance and order completion. A separate test covered cancellation, supplier failure and one verified refund.
- The newsletter test covered consent, pending and verified states, token replay, duplicate signup, the confirmation and welcome previews, campaign approval and preview, unsubscribe and exclusion after consent was withdrawn.
- The storefront fit four viewport widths. At 390 px with 150 ms simulated latency and 200 kB/s download throughput, the homepage heading appeared in 1.36 seconds locally. The selected axe WCAG checks found zero violations on the mobile storefront, owner login and privacy page. These checks cover those pages and that browser setup.
- The [screenshot index](../screenshots-v3/README.md) lists 26 real browser captures. The accompanying WebM records collection transitions, catalog browsing, product zoom, cart and checkout.

## Credentials and production checks

The [production setup guide](shasper-3-production.md) describes the remaining owner steps. A public deployment and physical-phone check still require your hosting account, domain and Supabase project. Confirm Auth roles, recovery, storage policies, expiry and a database plus receipt restore on the hosted service.

Resend inbox delivery, DNS, SMTP recovery, email rendering across actual mail apps, signed provider callbacks, Telegram messages and WhatsApp delivery still require a verified sender, a private owner chat and authorized test recipients. Demonstration email screenshots are local browser captures. Live receiving-number display and copying require a release-approved staging receiving account. A real EcoCash receipt and a separate outgoing refund must be reconciled by the merchant before customer checkout is opened. Neither an automatic EcoCash API nor a merchant API key is required for this launch.

Confirm published policies, support details, retention and any applicable Zimbabwean registration or licensing obligations before handling live customer information. The generated catalog photos represent demonstration listings. Photograph actual inventory or use authorized supplier imagery for production.

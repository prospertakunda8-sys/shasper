# SHASPER security and readiness audit

Reviewed on 10 December 2026. The review covers the Windows demonstration, the production build, and the server routes for administration, reservations, deposit verification, tracking, receipts and refunds. Hosted integrations require a second verification pass with the actual services.

## Findings and fixes

| Area | Finding | Resolution |
| --- | --- | --- |
| Production payment release | Dashboard settings could open hosted reservations after the database was connected. | Hosted checkout also requires the deliberate deployment flag, an HTTPS origin and secure cookies. Merchant details and policy approval are still required. The live preview runs with the flag off. |
| Customer payment instructions | Changing store settings could change the receiving account shown on an outstanding order. | New hosted orders save the receiving details with the order. Previously saved amounts and private tracking links are preserved. |
| Checkout and deposits | A checkout retry could reuse an existing submission key with changed details. | The server now binds retries to the normalized request and customer identity. Identical retries reuse the existing order. Browser-supplied amounts are ignored. Confirmation still requires the exact USD amount and a manual review of the actual incoming transaction. |
| Refund management | The owner could enter a refund reference without supplying its actual amount and currency. A deposit-only request could hold an order after its balance had been paid. | Confirmation now checks the outgoing reference, exact same USD amount, pending refund record and one-time state transition. The incoming deposit reference is rejected. Orders with a collected balance follow the support channel for a broader return review. |
| Administration | A hosted customer could submit credentials at the admin sign-in page, then encounter a redirect with little context. An order link could lose its destination during sign-in. | The admin login checks the server-side owner or manager role. Signed-out order links retain their validated internal order destination. Server authorization remains in force for orders, financial exports and private files. |
| Customer privacy | A failed claim could leave an unattached receipt upload. | Unattached claim receipts are cleaned up. Private receipt URLs require an admin session and use `no-store`. Public tracking shows the order and delivery window without showing the street address. |
| Delivery reminders | A queued delivery reminder could remain after a verified order entered cancellation or refund review. | Pending reminders are cancelled when the order status makes the delivery obsolete. |

## Verified on the local preview

- The walkthrough published a demonstration product, took a guest reservation, submitted a test reference, recorded a verified demo deposit, moved the item through sourcing and scheduled delivery.
- The browser suite checks unauthorized admin requests, cross-origin mutations, access to the protected receipt, privacy headers on tracking, duplicate requests and transaction references, wrong deposit and refund amounts, refund currency, and repeated confirmation.
- A public tab that was already open showed the newly created product after the owner saved it in a second tab. A fresh browser could open the same listing. Customer tabs refresh the catalogue on navigation or when they regain focus.
- After replacing the running preview process and reopening the same database, the edited listing still showed $66.99. Order SHP-2026-000001 retained its scheduled delivery and original $56.99 remaining balance. Chrome at 390 px followed the protected order link through sign-in back to the order and opened guest tracking without exposing the delivery address.
- The production build, TypeScript, ESLint, eight unit/database tests and three Playwright tests passed.
- The dependency registry audit returned zero known advisories for production dependencies at the time of review. It covers known package advisories.

## Checks before accepting customer payments

1. Verify hosted role enforcement with separate owner and customer accounts, Auth email confirmation and recovery, secure cookies, database permissions, and private receipt access. Keep server credentials in the host's secret settings.
2. Verify both Postgres and receipt/media backups and a restore. Define retention periods for customer contact details, receipt images, logs and exports. Keep private tracking URLs out of analytics and logging where the host allows redaction. Use an authorized test customer on a real phone to exercise the complete admin flow.
3. Confirm the EcoCash receiving arrangement and reconcile an authorized test deposit and an actual outgoing refund with EcoCash records. Review the published reservation and refund policy with the owner.
4. Verify Telegram delivery and retries on the owner’s phone and test the WhatsApp draft with an authorized recipient. The preview does not send live notifications or release real payments.

Follow [production setup](production-setup.md) to stage the integrations and commercial hosting.

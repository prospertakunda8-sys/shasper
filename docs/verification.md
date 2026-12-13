# SHASPER verification and launch status

## Local verification

The application was built in the authorized workspace and exercised on Windows using Chrome against the Next.js production build. Tests use an isolated embedded PostgreSQL database and 36 clearly marked demonstration listings.

- TypeScript and ESLint passed. The Next.js production build completed successfully.
- Eight unit and PostgreSQL integration tests passed. They cover minor-unit pricing, deposit rules, database constraints, transactional rollback, verified-deposit records, the EcoCash sandbox response contract and the hosted payment release settings.
- All three browser tests passed. They cover responsive storefront navigation at 390, 768, 1024 and 1440 pixels, administrator authentication, product creation and image upload, guest reservation, payment claim clarification and manual verification, tracking access, sourcing, adjusting a delivery fee, scheduling delivery, generating a WhatsApp draft, recording a balance, completing a sale, cancellation and a recorded refund.
- Duplicate order submissions, duplicate payment references, incorrect payment amounts, duplicate refunds, unrecognized tracking links and browser-submitted prices are tested. The browser suite checks that the notification outbox contains the expected order events.
- The [screenshot index](../screenshots/README.md) links to 17 captures from the running application.

## Built and awaiting external configuration

- Hosted PostgreSQL, Supabase Authentication and the private Storage bucket require a Supabase project, server credentials and the hosted migration. Verify email confirmation, recovery, account data boundaries and storage access on that project.
- Telegram delivery and retries require an authorized bot, chat ID and scheduler. Notification events were verified in the local outbox. Phone receipt and recovery from a live delivery failure remain to be verified.
- Manual EcoCash payment and refund records were exercised with demonstration orders. The owner still needs to verify approved receiving details and reconcile a real incoming deposit and outgoing refund before opening reservations.
- Android and iPhone installation and camera uploads require physical-device checks. Desktop and mobile browser widths, gallery upload and the admin web manifest were exercised or inspected locally.

## Remaining production work

- Deploy to an approved commercial host, connect the domain over HTTPS, configure backups and monitoring, approve the policies, publish owner support details and replace the demonstration listings.
- The EcoCash sandbox transport supports the documented charge, lookup and refund requests. There is no live automated checkout, authenticated merchant callback or automatic settlement reconciliation. Production work depends on merchant approval and a provider contract that identifies the verified currency, amount and recipient.
- WhatsApp click-to-chat generates a draft. Automated WhatsApp Business messaging and live message delivery are outside the verified implementation.
- The launch implementation uses USD and persists guest carts on the current device. The local database uses real PostgreSQL semantics. The hosted Supabase environment must pass its own integration and security checks before accepting customer data or money.

See the [security and readiness audit](security-audit.md) for the preview review and [production setup](production-setup.md) for the hosted configuration.

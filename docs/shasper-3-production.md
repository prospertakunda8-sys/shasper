# SHASPER 3.0 setup

## Windows owner access

Open `START_SHASPER.bat` from the SHASPER project. The launcher uses the private `.env.local` stored beside it and opens the local demo. It prints the storefront and administrator URLs. The default port is 3000, and the launcher chooses the next free port when another service is already using it. Use `SHASPER_ADMIN_PASSWORD` from the `.env.local` in the same project folder. Keep the password off chat, screenshots and Git.

Use `START_SHASPER.bat --reset-password` from the project to regenerate only the local owner password, then stop and restart the server. Preserve `SHASPER_SECRET` because it signs existing tracking and unsubscribe links. The Windows launcher rejects a hosted database configuration. Hosted owner recovery uses the verified Supabase user and Supabase Auth recovery, with production SMTP configured.

The original failure was reproduced in Chrome. A valid password worked at `127.0.0.1`, while `localhost` failed the origin check. The app now accepts the matching-port loopback aliases in demo mode. The hosted site still requires the configured HTTPS origin.

## Initial payment method

1. Confirm with EcoCash that your receiving number is authorized for USD business collections. Open **Admin → Payment settings** and save that number and the registered account name. A public merchant identifier is optional.
2. Select a fixed or percentage deposit. Override it on actual products through **Products** if needed. Use specific, accurate photographs for live product listings.
3. Verify your incoming and outgoing records with an authorized EcoCash test and approve the payment, refund and published policy checks. Verify the expected customer notification and receipt handling on your phone.
4. Keep the hosting variable `SHASPER_LIVE_PAYMENTS_ENABLED=0` during staging. After approval, set it to `1` and enable the dashboard's live-reservations switch. The server additionally requires HTTPS, secure cookies, the hosted database and saved approvals. Editing the recipient or payment instructions closes checkout until those details are reviewed again.
5. Check each customer claim against the actual incoming transfer. Confirm the transaction reference, USD amount and destination account before crediting an order. For a refund, record the separate outgoing reference and verify its exact USD amount.

This launch uses manual receiving and verification. The documented sandbox adapter remains in the repository for a future upgrade. [EcoCash merchant information](https://ecocash.co.zw/merchants/) · [Optional Online Payments documentation](https://developers.ecocash.co.zw/docs/online-payments)

## Email delivery and newsletter

1. Create a Resend account and add a domain or sending subdomain. Add the DNS records shown by Resend and wait for verified status. Create a sending API key. [Resend domain setup](https://resend.com/docs/dashboard/domains/introduction)
2. Set `RESEND_API_KEY`, `SHASPER_EMAIL_FROM` (for example `SHASPER <orders@your-verified-domain.example>`) and `SHASPER_ORIGIN` as private environment settings where applicable. In **Store settings**, enter your real public business mailing address and support email. Marketing requires both.
3. Add a Resend webhook for delivered, bounced, complained, failed and suppressed events at `/api/email/webhook`. Store its signing secret as `RESEND_WEBHOOK_SECRET`. Email acceptance by Resend and mailbox delivery are recorded separately. [Send Email API](https://resend.com/docs/api-reference/emails/send-email) · [Webhook verification](https://resend.com/docs/dashboard/webhooks/verify-webhooks-requests)
4. Schedule an authenticated GET to `/api/notifications` every five minutes with `Authorization: Bearer <CRON_SECRET>`. The same endpoint retries Telegram notifications, dispatches scheduled campaign mail and processes pending email. Provider idempotency keys are reused inside the documented 24-hour window. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)
5. Use your own authorized inbox to test a sign-up, the confirmation link, the welcome message and unsubscribe. Place a separate demonstration reservation with an email address and verify that its deposit confirmation arrives after review. Use **Admin → Newsletter** to verify delivery state and check whether any message bounced. Complete the test on your actual mail provider and phone before launch.
6. To send a campaign, save a draft, preview the content, request a test to your owner account and explicitly approve the send. Choose a Harare time to schedule it. Only confirmed recipients are included. The send worker checks eligibility again and removes queued messages for withdrawn consent.

The local demonstration records **preview** messages in **Admin → Newsletter → Email delivery log**. Open a preview to test its confirmation or unsubscribe link. A preview does not send to an inbox. Existing email addresses from the old signup remain **unverified** until a fresh opt-in.

Resend lists a free transactional allowance of 3,000 emails per month and 100 per day. Confirmation, welcome, order and individual campaign messages share the sending service; monitor its quota and policy requirements. A sending domain and SMTP/inbox needs can cost extra. The hosted Supabase Auth provider handles password recovery emails through its SMTP configuration. [Resend pricing](https://resend.com/pricing) · [Resend acceptable use](https://resend.com/legal/acceptable-use) · [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Hosting, Telegram and privacy

Use the [production setup guide](production-setup.md) for Supabase SQL migrations, owner provisioning, Storage, the authorized Telegram chat and WhatsApp. The same migration command now applies the communications and delivery-approval schema without activating historic newsletter addresses.

For staging, the free plans can be enough to validate the app with customer payments disabled. Render's free service documentation says to use it for development and previews; Supabase Free can pause after inactivity. Railway Hobby starts at a $5 usage floor and can incur more usage. Confirm the intended commercial plan with the provider and check runtime cost before choosing it for launch. Render Starter is $7/month for compute. A Render cron job has a $1 monthly minimum; Supabase Pro starts at $25/month. That paid stack starts around $33/month before tax, domain or extra usage. A reliable, always-on full stack at $0–$5/month was not verified. [Render free limitations](https://render.com/docs/free) · [Render Starter](https://render.com/articles/render-vs-railway) · [Render cron](https://render.com/docs/cronjobs) · [Railway pricing](https://railway.com/pricing) · [Supabase pricing](https://supabase.com/pricing)

Before using customer information for live business, confirm the operator’s identity, business contact, retention periods, hosting regions, transfer safeguards, and relevant licensing or data protection officer obligations with POTRAZ or qualified local advice. The storefront displays the policy version and records an effective date after owner approval. [Zimbabwe Cyber and Data Protection Act](https://zimlii.org/akn/zw/act/2021/5/eng%402022-03-11) · [POTRAZ S.I. 155 of 2024](https://www.potraz.gov.zw/wp-content/uploads/2025/02/sI-155-of-2024-Cyber-and-Data-Protection-Normal_240913_1250178.pdf)

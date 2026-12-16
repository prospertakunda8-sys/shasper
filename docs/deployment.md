# Deployment and launch verification

For a short owner walkthrough, see [production setup](production-setup.md). Keep `SHASPER_LIVE_PAYMENTS_ENABLED=0` while configuring the hosted store and verifying authorized payment and refund procedures.

## Hosting

A Node host that stays online with the owner's PC switched off is required. A commercial Next.js deployment can use a paid Vercel Pro project or an independently managed Node host with an HTTPS reverse proxy. Vercel Hobby is limited to personal, non-commercial use. Confirm commercial terms and costs before choosing a provider. [Vercel terms](https://vercel.com/legal/terms) · [Vercel Pro](https://vercel.com/docs/plans/pro-plan)

1. Create a hosted Supabase project. Configure an environment with `SHASPER_DEMO=0`, `DATABASE_URL`, `SHASPER_ORIGIN`, `SHASPER_SECRET`, `SECURE_COOKIES=1`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Use the TLS connection details supplied by Supabase. Give `SHASPER_SECRET` at least 32 random characters and back it up securely. Rotation requires a deliberate migration because private order links depend on it. Set `TRUST_PROXY=1` only for a proxy that overwrites trusted forwarding headers.
2. Run `npm run migrate` with the hosted database credentials. Run `supabase/storage.sql` in Studio or create the private `shasper-media` bucket there with the same constraints. Keep both the database URL and the Storage service role server-side. Keep RLS enabled.
3. Enable email confirmation and configure production SMTP in Supabase. Set the real Site URL and allow the app's `/api/auth/callback` redirects for confirmation and recovery. Create and verify the owner's account in the Auth console. Grant the owner role with `npm run admin:setup -- OWNER_AUTH_USER_UUID`. Use Supabase's account recovery and protect dashboard access with suitable administrator MFA controls before accepting live payments. [Supabase SSR](https://supabase.com/docs/guides/auth/server-side) · [Supabase migrations](https://supabase.com/docs/guides/local-development/database-migrations) · [Storage security](https://supabase.com/docs/guides/storage/security/access-control)
4. Deploy using `npm run build` and `npm run start`, or the Next.js integration at the chosen host. Connect the domain in the host settings, apply the DNS records it provides and wait for managed HTTPS. Use that public HTTPS origin in `SHASPER_ORIGIN`. Make the hosting scheduler send bearer-authenticated GET requests to `/api/notifications` at least every five minutes. Store a random `CRON_SECRET` in the scheduler and app.
5. Use private server logs with error monitoring. Avoid logging full request bodies, tracking URLs, credentials, receipt paths or customer PII. Configure database backup and restoration tests plus a separate object backup. The Supabase database backup does not contain the Storage file bodies. [Supabase backups](https://supabase.com/docs/guides/platform/backups)

## Manual EcoCash

Confirm the authorized receiving arrangement with EcoCash. Enter the registered recipient, correct receiving number, payment instructions and support contact in Settings. The implementation accepts USD. Check an actual incoming transaction and its currency and amount before confirming a claim. For refunds, record the real outbound reference after verifying the transfer. References and screenshots are customer claims.

Replace demonstration listings with authorized inventory and photography. Review product warranty wording and approve the actual reservation, refund and privacy terms with appropriate Zimbabwean advice before turning on live reservations. Keep the live toggle off until the owner tests the transactions and refund process using their authorized setup.

## EcoCash merchant API

To rehearse the phone prompt on a SHASPER payment page, configure the four `ECOCASH_SANDBOX_*` variables from `.env.example` in the local `.env.local`. Use the Instant Payments sandbox credentials, the sandbox merchant number in the portal, and your verified test handset. Sign in as the local owner, reserve a demo product in the same browser, and press **Send sandbox phone prompt** on its payment page. **Check EcoCash status** reads the same test after a refresh or a restart. The sandbox reference is separate from the demonstration order’s payment records.

The optional `lib/ecocash-sandbox.ts` transport implements documented sandbox charge, lookup and refund calls with EcoCash HTTP Basic authentication. Sandbox outcomes are never treated as verified payments. The public lookup example omits amount, currency and merchant identity, and the public callback contract does not document sender authentication. Before wiring a live adapter into checkout, obtain approved credentials, assigned production endpoint details, an authoritative method to reconcile those fields, a callback verification contract, and settlement approval. The app never asks for a customer's EcoCash PIN. [EcoCash Online Payments](https://developers.ecocash.co.zw/docs/online-payments) · [EcoCash go-live process](https://developers.ecocash.co.zw/docs/go-live)

## Telegram notifications

1. Open the official [BotFather](https://t.me/BotFather) in Telegram, send `/newbot` and follow the prompts. Copy the private token to your hosting provider's secret settings as `TELEGRAM_BOT_TOKEN`.
2. Open a private conversation with the new bot from the owner's phone and press **Start**. To identify the authorized chat, call `getUpdates` from your own trusted local tool and read `result[].message.chat.id` from that private conversation. Keep the token out of browser history, screenshots, shell history and chat. Set `TELEGRAM_CHAT_ID` to the matching chat ID.
3. Trigger a controlled reservation after deployment. Confirm the notification both on the phone and as `sent` in Admin → Notifications. Test recovery by restoring a temporarily unavailable configuration and observing the scheduled retries.
4. The app logs and retries delivery without customer street addresses or phone numbers. WhatsApp buttons open drafted messages for the owner to review and send. [Telegram bot setup](https://core.telegram.org/bots/tutorial) · [Telegram update API](https://core.telegram.org/bots/api#getupdates)

## Verify before taking orders

- On a separate customer device, test registration, confirmation, recovery, guest checkout and private tracking over HTTPS.
- On an owner phone, verify administrator access, installation where supported, uploads from the camera and gallery, and delivery scheduling.
- Verify one authorized deposit and refund end to end. Reconcile both against EcoCash records and the ledger.
- Test notification delivery with the dashboard closed and use the scheduler to confirm retries and reminders.
- Confirm that demonstration products are archived, business contact details are accurate, the approved policies are published, backups restore correctly, and launch checks pass on desktop and mobile.

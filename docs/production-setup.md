# SHASPER production setup

The live preview on your Windows PC uses its own PostgreSQL demonstration database. In the project folder, open `.env.local` in a local editor and use the value of `SHASPER_ADMIN_PASSWORD` at [local admin sign-in](http://127.0.0.1:3000/admin). The demo account uses a password only. Keep the local credentials and demonstration database on your PC.

## 1. Choose a commercial host

| Option | Published starting cost | What it covers |
| --- | ---: | --- |
| Railway Pro | $20/month minimum | Usage-based Node hosting intended for production applications. The base fee includes the first $20 of resource usage. Add a small scheduled service for Telegram retries when needed. [Railway pricing](https://railway.com/pricing) · [Terms](https://railway.com/legal/terms) |
| Vercel Pro | $20/month | Managed Next.js hosting with included usage credit and higher usage billed separately. The Pro plan supports commercial projects. [Vercel pricing](https://vercel.com/pricing) · [Terms](https://vercel.com/legal/terms) |
| Render Starter web service | $7/month compute | Always-on Node hosting for a small store. Starter provides 512 MB RAM, so check memory with representative checkout and upload traffic. A Render cron service has a $1 monthly minimum. [Render pricing](https://render.com/pricing) · [Starter compute](https://render.com/articles/render-vs-railway) · [Cron billing](https://render.com/docs/cronjobs) |

Supabase Free is useful for staging and may pause after inactivity. Supabase Pro starts at $25/month. The low-cost starting combination is **Render Starter, Supabase Pro and one Render cron job at about $33/month**. Railway Pro or Vercel Pro with Supabase Pro starts around **$45/month** before separate scheduler costs. These estimates exclude taxes, overages, the domain and transactional email. Vercel Hobby is for personal, non-commercial use. [Supabase pricing](https://supabase.com/pricing) · [Vercel plan restriction](https://vercel.com/docs/plans/hobby)

## 2. Set up Supabase and owner sign-in

1. Create a Supabase project for the hosted staging store. Open **Connect** and copy the PostgreSQL connection string. Use TLS with the provider's trusted configuration. The session pooler is an option for IPv4-only hosting. Keep the PostgreSQL URL and password in the host's secret environment settings. [Supabase database connections](https://supabase.com/docs/guides/database/connecting-to-postgres)
2. With `DATABASE_URL` supplied to a trusted shell, run `npm run migrate` from the SHASPER project. In the Supabase SQL editor apply `supabase/storage.sql` to create the private `shasper-media` bucket. The public product URLs are served through SHASPER, while receipt files remain owner-only.
3. In **Authentication**, configure a production SMTP provider, email confirmation, the Site URL and the allowed redirects `https://YOUR-DOMAIN/api/auth/callback` and `https://YOUR-DOMAIN/api/auth/callback?next=reset`. Create and verify the owner's Auth account, copy its user UUID, then run `npm run admin:setup -- YOUR-AUTH-USER-UUID`. Use separate accounts when someone else needs staff access. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
4. Add the environment values below on the host. Use an independently generated random secret for each secret setting. Keep `SHASPER_SECRET` backed up privately. It is used for existing private tracking links.

| Host environment setting | Value |
| --- | --- |
| `SHASPER_DEMO`, `SHASPER_SEED` | `0` |
| `SHASPER_LIVE_PAYMENTS_ENABLED` | `0` during staging and verification |
| `SECURE_COOKIES` | `1` |
| `SHASPER_ORIGIN` | The exact public HTTPS origin, with no trailing slash |
| `DATABASE_URL` | Supabase PostgreSQL connection string |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | The project URL and publishable Auth key |
| `SUPABASE_SERVICE_ROLE_KEY` | The private service role credential accepted by the Storage worker |
| `SHASPER_SECRET`, `CRON_SECRET` | Separate random values of at least 32 characters |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | The bot settings from step 3 |

5. Deploy the project using Node.js 22 or newer. Use `npm ci` and `npm run build`, with `npm run start` for a Node web service. Managed Next.js hosting supplies the start step automatically. Add your domain and wait for HTTPS before testing sign-in. Confirm browser cookies, the private receipt bucket and role enforcement on the hosted site. Configure backups for both PostgreSQL and the Storage objects. Create actual listings in the hosted admin using supplier-approved details and photos. Demo data stays on your PC. [Supabase backups](https://supabase.com/docs/guides/platform/backups)

## 3. Configure Telegram

1. Open [BotFather](https://t.me/BotFather) in Telegram and send `/newbot`. Save the issued token as `TELEGRAM_BOT_TOKEN` in the host's secrets. On your phone, open the new bot's private chat, tap **Start** and send a short test message.
2. In a private PowerShell 7 session on your PC, run the following to get the private chat ID without placing the token in shell history. Enter the value as `TELEGRAM_CHAT_ID` in the host settings.

   ```powershell
   $shasperBotToken = Read-Host -Prompt 'Telegram bot token' -MaskInput
   try {
     $shasperUpdates = Invoke-RestMethod -Uri "https://api.telegram.org/bot${shasperBotToken}/getUpdates" -ErrorAction Stop
     $shasperUpdates.result | Where-Object { $_.message.chat.type -eq 'private' } |
       ForEach-Object { $_.message.chat.id } | Select-Object -Unique
   } catch {
     Write-Error 'Telegram request failed. Check the token and send the bot a new message.'
   } finally {
     Remove-Variable shasperBotToken,shasperUpdates -ErrorAction SilentlyContinue
   }
   ```

3. Configure a scheduler to send an authenticated GET to `/api/notifications` about every five minutes. Pass the secret as `Authorization: Bearer <CRON_SECRET>`. A manual scheduler run should succeed. On Vercel Pro, a project cron for this route can supply the bearer token automatically when `CRON_SECRET` is configured. [Telegram bot tutorial](https://core.telegram.org/bots/tutorial) · [Telegram getUpdates](https://core.telegram.org/bots/api#getupdates) · [Vercel cron security](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)
4. In staging, verify a controlled notification reaches the authorized phone while the dashboard is closed. Then confirm that the job retries a failed send after the configuration is restored. Keep a working private admin deep link in the notice.

## 4. Configure EcoCash without opening checkout

1. Confirm the receiving arrangement with EcoCash for SHASPER and for USD deposits. In **Admin → Payment settings**, enter the exact registered recipient name, receiving number and approved customer instructions. Keep **Open customer reservations** unchecked and keep `SHASPER_LIVE_PAYMENTS_ENABLED=0`.
2. Review the reservation and refund terms with the owner. Rehearse deposit verification and refunds with demonstration orders. In a controlled merchant test, reconcile the reference, amount, currency and account record for the incoming deposit and the actual outgoing refund. Customer receipts are supporting information.
3. Once the owner has verified the receiving arrangement, published policies and payment and refund procedures, record all three approvals in **Payment settings**. Enable the deployment flag and open reservations in the dashboard. The deployment flag can pause deposits while existing orders and claims remain available.
4. Automated EcoCash payments have a separate merchant approval and reconciliation process. The included transport is for the documented sandbox responses. [EcoCash merchant information](https://ecocash.co.zw/merchants/) · [EcoCash go-live guide](https://developers.ecocash.co.zw/docs/go-live)

## 5. Configure WhatsApp and check the phone workflow

1. In **Admin → Settings**, enter your business number in **Support WhatsApp** in Zimbabwe's international format, for example `+2637XXXXXXXX` with your real digits. The public support link opens WhatsApp with that number.
2. From an order in Admin, select the message template and tap **Open drafted WhatsApp message**. Review the recipient, delivery window, balance and wording, then send from your phone when ready. [WhatsApp click-to-chat](https://faq.whatsapp.com/5913398998672934/)
3. Open the hosted HTTPS admin URL on your phone and add it to the home screen if desired. Test sign-in, photo upload, order review and scheduling on the actual phone. Use a non-admin customer account to verify that the admin dashboard and receipts stay private. [Install from Safari on iPhone](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26)

## 6. Configure email and newsletter delivery

Follow the [SHASPER 3.0 setup guide](shasper-3-production.md#email-delivery-and-newsletter) for Resend, DNS, mailbox verification, campaign approval and email delivery logs.

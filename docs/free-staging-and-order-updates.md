# Free staging and customer updates

The $0 setup is a public test site with real checkout disabled. Render Free can sleep after 15 minutes without traffic. Supabase Free can pause an inactive project. Use test data and the normal private tracking page while validating the app. [Render Free](https://render.com/docs/free) · [Supabase plans](https://supabase.com/pricing)

## Set up the test site

1. Sign in to Render and Supabase. Create a Supabase **Free** project. Keep its database password and credentials in your account's secret storage.
2. Run `npm run migrate` with the Supabase connection string in a trusted shell, create the private Storage bucket using `supabase/storage.sql`, and configure the hosted owner identity. The [production setup](production-setup.md) has the SQL, storage and owner steps.
3. Connect the SHASPER source repository in Render, then use `render.yaml` to create the free web service. Set the listed database and Auth settings as secrets. Use the exact HTTPS address Render assigns as `SHASPER_ORIGIN`. Confirm the free plan before deployment.
4. In a second browser, check the public storefront and owner login. Use the separate local demo for full reservation rehearsals. The public staging site starts with reservations closed.

## How customer updates work

- **Tracking link only** is available without an email inbox or messaging account. The customer saves the private link shown after checkout.
- **Email** uses Resend for reservation confirmation and later updates. Resend's free tier includes 3,000 transactional emails per month subject to daily limits. Customer-facing sending requires an owned, verified sender domain. Keep that limit shared with any other mail you send through the account. [Resend pricing](https://resend.com/pricing) · [Domain verification](https://resend.com/docs/dashboard/domains/introduction)
- **Text message** uses the Zimbabwe mobile number entered for delivery. InboxIQ lists Econet, NetOne and Telecel coverage and three free test texts, followed by prepaid SMS credits. Create an InboxIQ application and confirm the sender and credit cost in InboxIQ before sending production texts. The application records provider acceptance separately from network delivery. Check InboxIQ SMS History for delivery confirmation. [InboxIQ pricing](https://inboxiq.co.zw/pricing) · [SMS sending](https://docs.inboxiq.co.zw/sms/send) · [Delivery statuses](https://docs.inboxiq.co.zw/sms/statuses)

For SMS, add the private `INBOXIQ_USERNAME`, `INBOXIQ_PASSWORD`, and `INBOXIQ_APPLICATION_KEY` in Render. Set `SHASPER_SMS_DAILY_LIMIT` to the approved maximum number of send attempts, then set `SHASPER_SMS_ENABLED=1` only when ready. The app uses one short message with the private order link. Customers choose SMS at checkout and can stop future texts for that order on the tracking page. The local admin **Notifications** section previews demo messages. In production, SMS with an ambiguous provider response is marked for review to avoid sending a duplicate.

## Before accepting real orders

Confirm the hosted business contact details, terms, refunds and delivery areas. Add your authorized EcoCash USD receiving account in **Payment settings**. Check and approve a real test deposit and a separate outgoing refund with EcoCash. Test actual inbox and mobile delivery with authorized recipients before advertising those channels. Schedule authenticated calls to `/api/notifications` for queued jobs and retries when preparing production.

Leave `SHASPER_LIVE_PAYMENTS_ENABLED=0` until these checks are complete and the owner approves opening reservations. The free Render template leaves it off. No domain, paid compute or SMS credits are provisioned by the template.

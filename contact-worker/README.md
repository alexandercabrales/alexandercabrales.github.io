# Contact Worker

Receives the form on [contact.html](../contact.html), checks it, and emails the message. GitHub Pages doesn't run this code; it is deployed by hand to the Cloudflare account that owns cabralescritique.com.

## Before the first deploy

1. **Verify the address that will receive messages.** In that Cloudflare account, go to Compute > Email Service > Email Routing > Destination Addresses, add it, and open the link in the email Cloudflare sends. Unverified addresses are rejected.
2. **Check the Turnstile widget's hostnames.** It needs `alexandercabrales.com` (this covers `www`). Add `localhost` only if you want to send real messages from a local copy of the site.

## First deploy

Run these from this folder. Log in to the account that owns cabralescritique.com, not the one for alexandercabrales.com.

A new Worker can't be given its secrets ahead of time, so the first deploy needs `--secrets-file`. Without it, Wrangler stops and says the required secrets have not been set. Keep that file outside this repo, which is public, and delete it as soon as the deploy finishes.

1. Log in, then open a new file in your temp folder:

   ```powershell
   npx wrangler login
   notepad "$env:TEMP\contact-secrets.env"
   ```

2. Add these two lines with the real values after each `=`, then save and close:

   ```
   TURNSTILE_SECRET=
   DESTINATION_EMAIL=
   ```

3. Deploy, then delete the file:

   ```powershell
   npx wrangler deploy --secrets-file "$env:TEMP\contact-secrets.env"
   Remove-Item "$env:TEMP\contact-secrets.env"
   ```

The Worker's address is `https://contact-worker.alexcabrales.workers.dev`. It is the `action` of `<form id="contact-form">` in `contact.html`; if the address ever changes, change it there.

## Later changes

Secrets stay on the Worker, so later deploys don't need the file:

```powershell
npx wrangler deploy
```

To change one secret, run `npx wrangler secret put TURNSTILE_SECRET` or `npx wrangler secret put DESTINATION_EMAIL` and paste the new value when asked.

## If messages don't arrive

Open the Worker's logs in the Cloudflare dashboard. Failed sends are logged with one of [Cloudflare's error codes](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/#error-codes); `E_RECIPIENT_NOT_ALLOWED` means the destination address isn't verified yet.

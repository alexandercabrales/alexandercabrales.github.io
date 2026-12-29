# Contact Worker

Receives the form on [contact.html](../contact.html), checks it, and emails the message. GitHub Pages doesn't run this code; it is deployed by hand to the Cloudflare account that owns cabralescritique.com.

## Before the first deploy

1. **Verify the address that will receive messages.** In that Cloudflare account, go to Compute > Email Service > Email Routing > Destination Addresses, add it, and open the link in the email Cloudflare sends. Unverified addresses are rejected.
2. **Check the Turnstile widget's hostnames.** It needs `alexandercabrales.com` (this covers `www`). Add `localhost` only if you want to send real messages from a local copy of the site.

## Deploy

Run these from this folder. Log in to the account that owns cabralescritique.com, not the one for alexandercabrales.com.

```powershell
npx wrangler login
npx wrangler secret put TURNSTILE_SECRET
npx wrangler secret put DESTINATION_EMAIL
npx wrangler deploy
```

Paste each secret when asked, and never save either one in a file. The first `secret put` asks to create the Worker; answer yes.

The last command prints an address like `https://contact-worker.<your-subdomain>.workers.dev`. Put it in the `action` of `<form id="contact-form">` in `contact.html`, replacing `https://worker-address-goes-here.invalid`.

## If messages don't arrive

Open the Worker's logs in the Cloudflare dashboard. Failed sends are logged with one of [Cloudflare's error codes](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/#error-codes); `E_RECIPIENT_NOT_ALLOWED` means the destination address isn't verified yet.

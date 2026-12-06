# Passlune OAuth relay (Cloudflare Worker template)

Firefox and Edge extensions use a "Web application" OAuth client. Google
requires a `client_secret` for the token exchange with that client type, and
putting the secret inside an extension is unsafe. This Worker keeps the secret
in its own environment and adds it to the request.

It is stateless: the extension sends a code (or a refresh token), the Worker
forwards it to Google, and nothing is stored or logged.

## 1. Create the OAuth client

Follow `../GOOGLE_SETUP.md` sections 1–4. You need the **Client ID** and
**Client secret** of a **Web application** client, plus the redirect address of
your Firefox and/or Edge extension.

## 2. Configure

Edit `wrangler.toml`:

- `GOOGLE_CLIENT_ID` — your Web application client ID.
- `ALLOWED_REDIRECTS` — comma-separated exact redirect URLs, for example
  `https://0123456789abcdef.extensions.allizom.org/,https://abcdefghijklmnop.chromiumapp.org/`.
- `ALLOWED_ORIGINS` — comma-separated exact browser origins, for example
  `chrome-extension://abcdefghijklmnop`. Firefox `moz-extension://` origins are
  accepted automatically.

Put the secret in the Worker, never in a file:

```bash
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

## 3. Deploy

```bash
npx wrangler login
npx wrangler deploy
```

Copy the printed `https://passlune-oauth.<account>.workers.dev` address. In
`extension/firefox/lib/config.js` and/or `extension/chrome/lib/config.js`, set
`brokerUrl` to that address. Keep `webClientId` as your Web application client
ID; do **not** add a client secret to the extension.

## 4. Add the redirect addresses

After loading the extension, use the popup's **Show this browser's redirect
address** button. Add the same address to:

1. the **Authorized redirect URIs** of the Web application client in Google
   Cloud, and
2. `ALLOWED_REDIRECTS` in `wrangler.toml`.

Redeploy after editing `wrangler.toml`:

```bash
npx wrangler deploy
```

## Security notes

- Only `authorization_code` and `refresh_token` grants are accepted.
- `redirect_uri` must match `ALLOWED_REDIRECTS` exactly.
- The vault never passes through the relay; only OAuth codes and tokens do.
- The rate limit is best-effort (per Worker isolate), not a hard guarantee.
- If you change the client secret, run `npx wrangler secret put
  GOOGLE_CLIENT_SECRET` again and redeploy.

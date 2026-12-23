# Google Reviews API setup (Cloudflare Pages)

The site retrieves Google reviews server-side. OAuth secrets and refresh tokens must never be committed to this repository or exposed to browser JavaScript.

## Cloudflare Pages configuration

Create a Cloudflare KV namespace and bind it to the Production environment as **GBP_TOKENS**. The OAuth callback stores the refresh token and the selected Google Business Profile account/location IDs in this namespace.

Add these encrypted Production secrets/variables in Cloudflare Pages > aviv-zedek-law > Settings > Variables and Secrets:

- `GOOGLE_CLIENT_ID` (secret or plain variable; it is an OAuth client identifier)
- `GOOGLE_CLIENT_SECRET` (encrypted secret)

## Google OAuth client

Create an OAuth 2.0 Web application client in Google Cloud project `aviv-zedek-law-reviews`. Configure this exact authorized redirect URI:

`https://zedek-law.co.il/api/google-oauth-callback`

Configure the OAuth consent screen with the office website and privacy policy, and authorize only the intended Google account. The flow requests `openid`, `email`, and `https://www.googleapis.com/auth/business.manage`. The callback accepts only the verified account `aviv7177@gmail.com`.

## Authorization

After deploying the Pages Functions and configuring the KV binding and OAuth secrets, open:

`https://zedek-law.co.il/api/google-oauth-start`

Sign in with the authorized Google account and grant the requested access. The callback verifies the account, discovers the Business Profile account and location through the official APIs, and stores the refresh token and IDs in Cloudflare KV. It does not display the token.

## Verification

Open `https://zedek-law.co.il/api/google-reviews`. A successful response contains `configured: true` and the latest reviews. The website renders only reviews returned by this endpoint and keeps a direct Google link as a fallback.

The endpoint caches reviews for five minutes. Do not add credentials, access tokens, or refresh tokens to source control.


Production deployment note: OAuth routes require the `GBP_TOKENS` KV binding and the `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` Production variables to be present in the active deployment.

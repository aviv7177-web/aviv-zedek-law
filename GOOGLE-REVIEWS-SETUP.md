# Google Reviews API setup (Cloudflare Pages)

The website includes a server-side endpoint at `/api/google-reviews`. It does not expose OAuth secrets in browser code.

Add these **encrypted environment variables** in Cloudflare Pages > aviv-zedek-law > Settings > Variables and Secrets (Production):

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REFRESH_TOKEN`
- `GBP_ACCOUNT_ID`
- `GBP_LOCATION_ID`

The Google account must be authorized for the Business Profile Reviews API and the Cloud project must have access to the relevant API. OAuth must request the Business Profile scope required by the current Google API version. Account and location IDs must be obtained from the authenticated Business Profile API, not guessed.

After adding the variables, redeploy. The homepage fetches the latest 10 reviews from the server endpoint. The endpoint caches responses for five minutes. If credentials or API access are absent, the page retains a direct link to Google reviews and does not fabricate content.

Do not commit OAuth credentials or refresh tokens to the repository.

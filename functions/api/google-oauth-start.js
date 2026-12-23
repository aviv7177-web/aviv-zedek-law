const REDIRECT_URI = "https://zedek-law.co.il/api/google-oauth-callback";
const SCOPE = "openid email https://www.googleapis.com/auth/business.manage";

export async function onRequestGet({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID) {
    return new Response("Google OAuth is not configured yet.", { status: 503 });
  }
  const stateBytes = new Uint8Array(32);
  crypto.getRandomValues(stateBytes);
  const state = Array.from(stateBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state
  }).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      "Set-Cookie": `gbp_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api/google-oauth-callback; Max-Age=600`,
      "Cache-Control": "no-store"
    }
  });
}

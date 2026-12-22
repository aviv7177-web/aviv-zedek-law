export async function onRequestGet({ request, env }) {
  const required = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN", "GBP_ACCOUNT_ID", "GBP_LOCATION_ID"];
  if (required.some((key) => !env[key])) {
    return Response.json({ configured: false, reviews: [] }, {
      headers: { "Cache-Control": "no-store" }
    });
  }
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: env.GOOGLE_REFRESH_TOKEN,
        grant_type: "refresh_token"
      })
    });
    if (!tokenResponse.ok) {
      return Response.json({ configured: true, error: "google_auth_failed", reviews: [] }, { status: 502 });
    }
    const token = await tokenResponse.json();
    const endpoint = new URL(
      `https://mybusiness.googleapis.com/v4/accounts/${encodeURIComponent(env.GBP_ACCOUNT_ID)}/locations/${encodeURIComponent(env.GBP_LOCATION_ID)}/reviews`
    );
    endpoint.searchParams.set("pageSize", "10");
    endpoint.searchParams.set("orderBy", "updateTime desc");
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token.access_token}` }
    });
    if (!response.ok) {
      return Response.json({ configured: true, error: "google_reviews_unavailable", reviews: [] }, { status: 502 });
    }
    const data = await response.json();
    const reviews = (data.reviews || []).map((review) => ({
      reviewer: review.reviewer?.displayName || "לקוח Google",
      rating: review.starRating || "",
      comment: review.comment || "",
      date: review.createTime || "",
      url: review.reviewReply?.comment ? null : null
    }));
    return Response.json({ configured: true, reviews }, {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=300" }
    });
  } catch {
    return Response.json({ configured: true, error: "reviews_service_error", reviews: [] }, { status: 502 });
  }
}

export async function onRequestGet({ request, env }) {
  const kv = env.GBP_TOKENS;
  const [refreshToken, accountId, locationId] = kv
    ? await Promise.all([kv.get("refresh_token"), kv.get("account_id"), kv.get("location_id")])
    : [null, null, null];
  const effectiveRefreshToken = refreshToken || env.GOOGLE_REFRESH_TOKEN;
  const effectiveAccountId = accountId || env.GBP_ACCOUNT_ID;
  const effectiveLocationId = locationId || env.GBP_LOCATION_ID;
  const required = [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, effectiveRefreshToken, effectiveAccountId, effectiveLocationId];
  if (required.some((value) => !value)) {
    return Response.json({ configured: false, reviews: [] }, {
      headers: { "Cache-Control": "no-store" }
    });
  }

  const googleError = async (response) => {
    let code = "";
    let message = "";
    try {
      const body = await response.json();
      const detail = body.error || body;
      code = typeof detail.status === "string" ? detail.status : "";
      message = typeof detail.message === "string" ? detail.message : "";
    } catch {
      message = "Google returned a non-JSON error response";
    }
    return {
      configured: true,
      error: "google_reviews_unavailable",
      google_http_status: response.status,
      google_error_code: code || undefined,
      google_error_message: message.slice(0, 400) || undefined,
      reviews: []
    };
  };

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: effectiveRefreshToken,
        grant_type: "refresh_token"
      })
    });
    if (!tokenResponse.ok) {
      const details = await googleError(tokenResponse);
      return Response.json({ ...details, error: "google_auth_failed" }, {
        status: 502,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const token = await tokenResponse.json();
    const endpoint = new URL(
      `https://mybusiness.googleapis.com/v4/accounts/${encodeURIComponent(effectiveAccountId)}/locations/${encodeURIComponent(effectiveLocationId)}/reviews`
    );
    endpoint.searchParams.set("pageSize", "10");
    endpoint.searchParams.set("orderBy", "updateTime desc");
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token.access_token}` }
    });
    if (!response.ok) {
      const details = await googleError(response);
      return Response.json(details, {
        status: 502,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const data = await response.json();
    const reviews = (data.reviews || []).map((review) => ({
      reviewer: review.reviewer?.displayName || "לקוח Google",
      rating: review.starRating || "",
      comment: review.comment || "",
      date: review.createTime || ""
    }));
    return Response.json({ configured: true, reviews }, {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=300" }
    });
  } catch {
    return Response.json({ configured: true, error: "reviews_service_error", reviews: [] }, {
      status: 502,
      headers: { "Cache-Control": "no-store" }
    });
  }
}

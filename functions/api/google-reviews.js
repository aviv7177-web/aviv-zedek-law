export async function onRequestGet({ env }) {
  const kv = env.GBP_TOKENS;
  const readCachedReviews = async () => {
    if (!kv) return null;
    try {
      const cached = await kv.get("reviews_cache", "json");
      return cached && Array.isArray(cached.reviews) ? cached : null;
    } catch {
      return null;
    }
  };
  const responseWithFallback = async (payload) => {
    const cached = await readCachedReviews();
    if (cached) {
      return Response.json({ ...cached, stale: true }, {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=60",
          "X-Reviews-Cache": "stale"
        }
      });
    }
    return Response.json(payload, {
      status: 502,
      headers: { "Cache-Control": "no-store" }
    });
  };
  const [refreshToken, accountId, locationId] = kv
    ? await Promise.all([kv.get("refresh_token"), kv.get("account_id"), kv.get("location_id")])
    : [null, null, null];
  const effectiveRefreshToken = refreshToken || env.GOOGLE_REFRESH_TOKEN;
  const effectiveAccountId = accountId || env.GBP_ACCOUNT_ID;
  const effectiveLocationId = locationId || env.GBP_LOCATION_ID;
  const required = [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, effectiveRefreshToken, effectiveAccountId, effectiveLocationId];
  if (required.some((value) => !value)) {
    const cached = await readCachedReviews();
    if (cached) {
      return Response.json({ ...cached, stale: true }, {
        headers: { "Cache-Control": "public, max-age=60, s-maxage=60" }
      });
    }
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
      return responseWithFallback({ ...details, error: "google_auth_failed" });
    }

    const token = await tokenResponse.json();
    const reviews = [];
    let pageToken = "";
    let googleTotalReviewCount = null;
    let fetchedReviewCount = 0;
    let pagesFetched = 0;
    let skippedNonHebrewCount = 0;
    const skippedLanguageCodes = {};
    const skippedReviewSamples = [];
    const seen = new Set();

    // Google Business Profile Reviews API allows up to 50 reviews per page.
    // Follow pagination so the site is not limited to the first 10 results.
    for (let page = 0; page < 10; page += 1) {
      const endpoint = new URL(
        `https://mybusiness.googleapis.com/v4/accounts/${encodeURIComponent(effectiveAccountId)}/locations/${encodeURIComponent(effectiveLocationId)}/reviews`
      );
      endpoint.searchParams.set("pageSize", "50");
      endpoint.searchParams.set("orderBy", "updateTime desc");
      if (pageToken) endpoint.searchParams.set("pageToken", pageToken);

      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token.access_token}` }
      });
      if (!response.ok) {
        const details = await googleError(response);
        return responseWithFallback(details);
      }

      const data = await response.json();
      pagesFetched += 1;
      if (googleTotalReviewCount === null && Number.isFinite(data.totalReviewCount)) {
        googleTotalReviewCount = data.totalReviewCount;
      }
      fetchedReviewCount += (data.reviews || []).length;
      for (const review of data.reviews || []) {
        const id = review.reviewId || `${review.reviewer?.displayName || ""}|${review.createTime || ""}|${review.comment || ""}`;
        if (seen.has(id)) continue;
        seen.add(id);

        const rawComment = review.comment || "";
        const isRatingOnly = !rawComment.trim();
        // Remove Google's appended translation before deciding which language to publish.
        const comment = rawComment.split(/\s*\(Translated by Google\)/i)[0].trim();
        const hebrewLetters = (comment.match(/[\u05D0-\u05EA]/g) || []).length;
        const latinLetters = (comment.match(/[A-Za-z]/g) || []).length;
        // Publish Hebrew comments only; keep rating-only reviews so every rating remains visible.
        if (!isRatingOnly && (hebrewLetters === 0 || latinLetters > hebrewLetters)) {
          continue;
        }

        reviews.push({
          reviewer: review.reviewer?.displayName || "לקוח Google",
          rating: review.starRating || "",
          comment,
          date: review.createTime || ""
        });
      }

      pageToken = data.nextPageToken || "";
      if (!pageToken) break;
    }

    const result = {
      configured: true,
      totalReviewCount: googleTotalReviewCount,
      fetchedReviewCount,
      publishedReviewCount: reviews.length,
      pagesFetched,
      updatedAt: new Date().toISOString(),
      stale: false,
      reviews
    };
    // Keep the last successful public review snapshot in KV so temporary Google
    // API or OAuth failures do not make the reviews section disappear.
    try {
      if (kv) await kv.put("reviews_cache", JSON.stringify(result));
    } catch {
      // A cache-write failure must not prevent fresh reviews from being served.
    }
    return Response.json(result, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=60" }
    });
  } catch {
    return responseWithFallback({
      configured: true,
      error: "reviews_service_error",
      reviews: []
    });
  }
}

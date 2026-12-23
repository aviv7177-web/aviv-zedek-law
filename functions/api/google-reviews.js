export async function onRequestGet({ env }) {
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
        return Response.json(details, {
          status: 502,
          headers: { "Cache-Control": "no-store" }
        });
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
        const language = String(review.languageCode || "").toLowerCase();
        const hasHebrewText = /[\u0590-\u05FF]/.test(rawComment);
        const isRatingOnly = !rawComment.trim();
        if (!hasHebrewText && !isRatingOnly) {
          skippedNonHebrewCount += 1;
          const code = language || "unspecified";
          skippedLanguageCodes[code] = (skippedLanguageCodes[code] || 0) + 1;
          skippedReviewSamples.push({ reviewer: review.reviewer?.displayName || "לקוח Google", comment: rawComment.slice(0, 500), language });
          continue;
        }
        // Google may append an automatic English translation to the original review.
        const comment = rawComment.split(/\s*\(Translated by Google\)/i)[0].trim();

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

    return Response.json({
      configured: true,
      totalReviewCount: googleTotalReviewCount,
      fetchedReviewCount,
      publishedReviewCount: reviews.length,
      pagesFetched,
      skippedNonHebrewCount,
      skippedLanguageCodes,
      skippedReviewSamples,
      reviews
    }, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=60" }
    });
  } catch {
    return Response.json({ configured: true, error: "reviews_service_error", reviews: [] }, {
      status: 502,
      headers: { "Cache-Control": "no-store" }
    });
  }
}

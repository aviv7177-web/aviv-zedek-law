(() => {
  const container = document.getElementById("google-reviews");
  if (!container) return;

  const stars = (rating) => {
    const map = { FIVE: 5, FOUR: 4, THREE: 3, TWO: 2, ONE: 1 };
    const n = map[rating] || 0;
    return "★".repeat(n) + "☆".repeat(5 - n);
  };

  const renderReviews = (reviews) => {
    container.replaceChildren();
    reviews.forEach((review) => {
      const item = document.createElement("article");
      item.className = "review-item";
      const head = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = review.reviewer;
      const rating = document.createElement("span");
      rating.className = "review-stars";
      rating.setAttribute("aria-label", "דירוג " + (review.rating || ""));
      rating.textContent = stars(review.rating);
      head.append(name, document.createTextNode(" "), rating);
      item.append(head);

      if (review.comment) {
        const comment = document.createElement("p");
        comment.className = "review-text";
        comment.textContent = review.comment;
        item.append(comment);
      }
      if (review.date) {
        const date = document.createElement("p");
        date.className = "review-date";
        const parsed = new Date(review.date);
        date.textContent = Number.isNaN(parsed.getTime()) ? "" : parsed.toLocaleDateString("he-IL");
        item.append(date);
      }
      container.append(item);
    });
  };

  const loadReviews = () => fetch("/api/google-reviews", {
    headers: { Accept: "application/json" },
    cache: "no-cache"
  })
    .then((response) => response.ok ? response.json() : Promise.reject())
    .then((data) => {
      if (!data.configured || !Array.isArray(data.reviews)) return;
      renderReviews(data.reviews);
    })
    .catch(() => {});

  loadReviews();
  // Refresh an open page periodically; server cache is limited to 60 seconds.
  window.setInterval(loadReviews, 60000);
})();

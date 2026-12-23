const REDIRECT_URI = "https://zedek-law.co.il/api/google-oauth-callback";
const ALLOWED_EMAIL = "aviv7177@gmail.com";

function page(title, message, status = 200) {
  return new Response(`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font:16px Arial,sans-serif;max-width:680px;margin:12vh auto;padding:24px;line-height:1.8;color:#17283b"><h1>${title}</h1><p>${message}</p><p><a href="/">חזרה לאתר</a></p></body></html>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function cookieValue(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const match = cookies.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return match ? match[1] : "";
}

function clearStateCookie() {
  return "gbp_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/google-oauth-callback; Max-Age=0";
}

async function googleJson(url, accessToken) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!response.ok) throw new Error("Google API request failed: " + response.status);
  return response.json();
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") || "";
  const savedState = cookieValue(request, "gbp_oauth_state");
  const finish = (response) => {
    response.headers.append("Set-Cookie", clearStateCookie());
    return response;
  };

  if (!state || !savedState || state !== savedState) {
    return finish(page("לא ניתן להשלים את החיבור", "אימות הבקשה נכשל. חזור לאתר והתחל את תהליך החיבור מחדש.", 400));
  }
  if (url.searchParams.get("error")) {
    return finish(page("החיבור לא אושר", "לא ניתנה הרשאה לחשבון Google. ניתן לחזור לאתר ולנסות שוב.", 400));
  }
  const code = url.searchParams.get("code");
  if (!code) return finish(page("החיבור לא הושלם", "Google לא החזירה קוד הרשאה. נסה שוב.", 400));
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GBP_TOKENS) {
    return finish(page("ההגדרה עדיין לא הושלמה", "חסרה הגדרת שרת נדרשת. לא נשמרו פרטי הרשאה.", 503));
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code"
      })
    });
    if (!tokenResponse.ok) {
      return finish(page("Google לא השלימה את ההרשאה", "לא הצלחנו להחליף את קוד ההרשאה. בדוק את הגדרות OAuth ונסה שוב.", 502));
    }
    const token = await tokenResponse.json();
    if (!token.refresh_token) {
      return finish(page("לא התקבל אישור מתמשך", "Google לא החזירה Refresh Token. יש להסיר את הרשאת האפליקציה מחשבון Google ולנסות שוב עם מסך ההסכמה.", 502));
    }

    const user = await googleJson("https://openidconnect.googleapis.com/v1/userinfo", token.access_token);
    if (user.email !== ALLOWED_EMAIL || user.email_verified !== true) {
      return finish(page("חשבון Google אינו החשבון המורשה", "יש להתחבר עם חשבון Google שאושר לחיבור הביקורות של המשרד.", 403));
    }

    const accountData = await googleJson("https://mybusinessaccountmanagement.googleapis.com/v1/accounts", token.access_token);
    const accounts = accountData.accounts || [];
    const locations = [];
    for (const account of accounts) {
      if (!account.name) continue;
      const endpoint = new URL(`https://mybusinessbusinessinformation.googleapis.com/v1/${account.name}/locations`);
      endpoint.searchParams.set("readMask", "name,title,storefrontAddress");
      endpoint.searchParams.set("pageSize", "100");
      const locationData = await googleJson(endpoint.toString(), token.access_token);
      for (const location of locationData.locations || []) {
        locations.push({ account, location });
      }
    }

    const matching = locations.filter(({ location }) =>
      (location.title || "").toLowerCase().includes("אביב צדק") ||
      (location.title || "").toLowerCase().includes("aviv zedek")
    );
    const selected = matching.length === 1 ? matching[0] : (locations.length === 1 ? locations[0] : null);
    if (!selected) {
      return finish(page("נדרשת בחירת מיקום", locations.length
        ? "נמצאו כמה מיקומים או שלא נמצא מיקום שתואם בבירור למשרד. לא נשמרו פרטי החיבור. נדרש לבחור את מיקום העסק הנכון לפני ההמשך."
        : "לא נמצא מיקום עסק בחשבון Google הזה. בדוק שהחשבון הוא בעל הרשאה לניהול פרופיל העסק."));
    }

    const accountId = selected.account.name.split("/").pop();
    const locationId = selected.location.name.split("/").pop();
    await env.GBP_TOKENS.put("refresh_token", token.refresh_token);
    await env.GBP_TOKENS.put("account_id", accountId);
    await env.GBP_TOKENS.put("location_id", locationId);
    await env.GBP_TOKENS.put("authorized_email", user.email);

    return finish(page("חשבון Google חובר בהצלחה", "ההרשאה נשמרה בשרת באופן מאובטח. כעת ניתן לבדוק את שליפת הביקורות באתר."));
  } catch (error) {
    return finish(page("אירעה שגיאה בחיבור", "לא הצלחנו להשלים את החיבור מול Google. לא מוצגים כאן פרטי אבטחה. אפשר לנסות שוב לאחר בדיקת הגדרות ה־API.", 502));
  }
}

const ZOHO_ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.in";
const ZOHO_CLIENT_ID = process.env.ZOHO_CLIENT_ID || "";
const ZOHO_CLIENT_SECRET = process.env.ZOHO_CLIENT_SECRET || "";
const ZOHO_REFRESH_TOKEN = process.env.ZOHO_REFRESH_TOKEN || "";

let cachedToken: string | null = null;
let tokenExpiryTime: number = 0;

export async function getZohoAccessToken(): Promise<string> {
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) {
    throw new Error("Zoho API credentials are not configured in your environment variables (.env.local).");
  }

  // Use cached token if valid (give 5-minute buffer)
  if (cachedToken && Date.now() < tokenExpiryTime - 300000) {
    return cachedToken;
  }

  try {
    const tokenUrl = `${ZOHO_ACCOUNTS_URL}/oauth/v2/token`;
    const params = new URLSearchParams({
      refresh_token: ZOHO_REFRESH_TOKEN,
      client_id: ZOHO_CLIENT_ID,
      client_secret: ZOHO_CLIENT_SECRET,
      grant_type: "refresh_token",
    });

    const res = await fetch(`${tokenUrl}?${params.toString()}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Zoho token refresh failed: ${res.status} - ${errText}`);
    }

    const data = await res.json();
    if (data.error) {
      throw new Error(`Zoho auth error: ${data.error}`);
    }

    cachedToken = data.access_token;
    // expires_in is usually 3600 seconds
    tokenExpiryTime = Date.now() + (data.expires_in || 3600) * 1000;

    return cachedToken!;
  } catch (error) {
    console.error("Zoho authentication error:", error);
    throw error;
  }
}

export async function checkZohoStatus(): Promise<boolean> {
  try {
    const token = await getZohoAccessToken();
    return !!token;
  } catch {
    return false;
  }
}

export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return raw.replace(/\/+$/, "");
}

export const SITE_NAME = "Twiggy Genie";
export const SITE_DESCRIPTION =
  "Safety-first food ordering across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune with allergen & diet enforcement built directly into every order.";

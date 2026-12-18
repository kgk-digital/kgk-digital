import { centsToDecimal, type Cents } from "../../domain/fees/money";

// PayPal.Me (specs § 8): the setting payment.paypal_me_url plus "/{amount}EUR",
// e.g. https://paypal.me/kgkev/30.00EUR. The member pays in PayPal; the app
// only records the declaration afterwards.
//
// Returns null when the setting is empty or is not a PayPal.Me address: the
// page then disables the button instead of sending money somewhere unknown.
export function paypalMeLink(baseUrl: string | null, amount: Cents): string | null {
  if (!baseUrl?.trim()) return null;

  let url: URL;
  try {
    url = new URL(baseUrl.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.hostname !== "paypal.me" && url.hostname !== "www.paypal.me") return null;

  // Only the account name: https://paypal.me/<name>
  const name = url.pathname.split("/").filter(Boolean)[0];
  if (!name || !/^[A-Za-z0-9._-]+$/.test(name)) return null;

  return `https://paypal.me/${name}/${centsToDecimal(amount)}EUR`;
}

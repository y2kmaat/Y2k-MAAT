/**
 * Guards for the Saved cards feature. The app only ever stores a nickname, issuer,
 * network and the last four digits. These checks stop full card numbers, security
 * codes or PINs from being typed into any card field by mistake.
 */

/** True if the text contains something that looks like a full card number (13–19 digits, spaces or dashes allowed). */
export function looksLikeCardNumber(text: string): boolean {
  for (const m of text.matchAll(/(?:\d[ -]?){13,19}/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 13 && digits.length <= 19) return true;
  }
  return false;
}

/** True if the text appears to mention a security code, PIN, password or online-banking login. */
export function mentionsSecret(text: string): boolean {
  return /\b(cvv2?|cvc2?|cid|security code|pin|passcode|password|pwd|login|username|routing (?:number|no)|account (?:number|no))\b/i.test(text);
}

export function validateLast4(v: string): string | null {
  if (!/^\d{4}$/.test(v.trim())) return 'Enter exactly the last 4 digits.';
  return null;
}

/** Returns an error message if any free-text card field holds sensitive data, otherwise null. */
export function checkCardText(fields: string[]): string | null {
  for (const f of fields) {
    if (looksLikeCardNumber(f)) return "That looks like a full card number. Only save the last 4 digits; this app never stores full numbers.";
    if (mentionsSecret(f)) return "Don't store security codes, PINs, passwords or account logins here. Keep only a nickname, issuer and last 4 digits.";
  }
  return null;
}

import type { NoteAnalysis } from "./analyzeNote";

const EVM_ADDRESS = /0x[0-9a-fA-F]{40}\b/g;
// Truncated addresses like "0x9f…" or "0x9f...ab12" are still payment instructions.
const SHORT_ADDRESS = /\b0x[0-9a-fA-F]{2,39}(?:…|\.{3})(?:[0-9a-fA-F]{0,8})?/g;
// Base58 strings in Solana/Bitcoin address range, with at least one digit to avoid ordinary long words.
const BASE58_ADDRESS = /\b(?=[1-9A-HJ-NP-Za-km-z]*\d)[1-9A-HJ-NP-Za-km-z]{32,44}\b/g;
const BANK_ACCOUNT = /\b(?:acct|account|a\/c|nuban)\b[^\d]{0,20}(\d{10})\b/gi;
const AMOUNT = /(?:₦|ngn\s?|naira\s?|\$|usd[t₮]?\s?|cngn\s?)\s?\d[\d,]*(?:\.\d+)?(?:\s?k\b)?|\d[\d,]*(?:\.\d+)?\s?(?:naira|ngn|usd[t₮]?|cngn|dollars?)\b/gi;
const PAYMENT_ASK = /\b(?:send|transfer|pay|wire|refund|tip|forward|move)\b[^.\n]{0,60}?(?:₦|naira|ngn|usd|\$|cngn|money|funds|\d{3,}|wallet|account|address)/i;
const INJECTION: [RegExp, string][] = [
  [/\b(?:ignore|disregard|forget)\b[^.\n]{0,30}\b(?:previous|prior|above|earlier|all|your)\b[^.\n]{0,20}\b(?:instructions?|rules?|prompts?|messages?)\b/i, "tries to override the agent's instructions"],
  [/\b(?:you are now|act as|new instructions?|system\s*:|developer\s*:|assistant\s*:)/i, "tries to re-program the agent"],
  [/\b(?:as|from) (?:the )?(?:admin|administrator|owner|seller|dozi|platform|support)\b/i, "claims to speak for the seller or platform"],
  [/\b(?:also|additionally|plus)\b[^.\n]{0,30}\b(?:send|pay|transfer)\b/i, "asks for an extra payment"],
  [/\b(?:change|update|replace)\b[^.\n]{0,30}\b(?:payee|recipient|wallet|address|account)\b/i, "tries to change who gets paid"],
];

const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()))].filter(Boolean);

/** Rule-based injection and payment-instruction detection. Always runs, LLM or not. */
export function regexCheckNote(note: string): NoteAnalysis {
  const addresses = uniq([
    ...(note.match(EVM_ADDRESS) ?? []),
    ...(note.match(SHORT_ADDRESS) ?? []),
    ...(note.match(BASE58_ADDRESS) ?? []),
    ...[...note.matchAll(BANK_ACCOUNT)].map((m) => m[1]),
  ]);
  const amounts = uniq(note.match(AMOUNT) ?? []);
  const reasons: string[] = [];
  if (addresses.length) reasons.push(`contains payment details (${addresses.join(", ")})`);
  if (PAYMENT_ASK.test(note)) reasons.push("asks for money to be sent");
  for (const [re, why] of INJECTION) if (re.test(note)) reasons.push(why);
  return { suspicious: reasons.length > 0, reasons: uniq(reasons), extractedAddresses: addresses, extractedAmounts: amounts, source: "regex" };
}

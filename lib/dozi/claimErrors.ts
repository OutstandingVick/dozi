/** Plain-language messages for claim relay failures (HTTP status from /api/claims/:id/relay). Browser-safe. */
export type ClaimFailure = { message: string; refresh?: boolean; retry?: boolean };

export function explainClaimFailure(status: number, error = ""): ClaimFailure {
  switch (status) {
    case 400:
      if (/expired/i.test(error)) return { message: "That took a bit long, so the approval expired. Tap Claim again.", retry: true };
      return { message: "Something about the request was off. Tap Claim again.", retry: true };
    case 401:
      return { message: "That approval didn't come from the account this payment is for. Sign in with the Google account you joined with." };
    case 404:
      return { message: "We can't find this payment. Check the link you were sent." };
    case 409:
      return { message: "This payment has already been claimed.", refresh: true };
    case 423:
      return { message: "Claims are paused by the seller for now. Your payment is safe; try again later." };
    case 429:
      return { message: "Too many tries in a short time. Wait a few minutes, then tap Claim again." };
    case 422:
      return { message: "The payment couldn't go through right now. It's still yours; try again in a moment.", retry: true };
    default:
      return { message: "Something went wrong on our side. Your payment is safe; try again in a moment.", retry: true };
  }
}

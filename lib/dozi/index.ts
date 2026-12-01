/**
 * Dozi has exactly four verbs: quote, convert, pay, receipt.
 * Nothing else is exported. There is deliberately no "send" or "transfer".
 */
export { quote } from "./verbs/quote";
export { convert } from "./verbs/convert";
export { pay } from "./verbs/pay";
export { receipt } from "./verbs/receipt";

export type { Quote, Decimals } from "./verbs/quote";
export type { Conversion } from "./verbs/convert";
export type { Payment, PayeeShare } from "./verbs/pay";
export type { Receipt, TxEntry, TagCheck, ExtraTx } from "./verbs/receipt";

export { checkCostSheet, checkFundsCover, checkNotDuplicate, checkPayeesAllowlisted, checkRate, envReferenceRate } from "./guards";
export type { GuardResult, ReferenceRateSource } from "./guards";

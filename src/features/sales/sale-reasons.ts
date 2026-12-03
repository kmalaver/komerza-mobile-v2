import type { Messages } from "@/shared/i18n";
import { formatMoney, formatNumber } from "@/shared/i18n/format";

import type { DirectSaleReason } from "./sales.logic";

/** SALE-32: a reason as a sentence, for the form's notice and for a refused save. */
export function reasonText(reason: DirectSaleReason, t: Messages): string {
  const text = t.sales.reasons;
  switch (reason.code) {
    case "amountMax":
      return text.amountMax(formatMoney(reason.max));
    case "frequencyDisabled":
      return text.frequencyDisabled(t.common.frequency[reason.frequency]);
    case "installmentsFixed":
      return text.installmentsFixed(reason.installments);
    case "interestFixed":
      return text.interestFixed(formatNumber(reason.rate));
    default:
      return text[reason.code];
  }
}

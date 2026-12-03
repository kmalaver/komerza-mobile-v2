import { Link } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Button, DataRow, IconState, SellCard, type IconStateProps, type TagProps } from "@/components/ui";
import { SEMAPHORE_LOOK } from "@/features/sales/sale-look";
import { installmentValue } from "@/features/sales/sales.logic";
import type { Messages } from "@/shared/i18n";
import { formatMoney, formatNumber } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

import type { CollectionItem } from "./collections.types";

/**
 * A loan of the route (COLL-21..24; Figma "Recaudos" with what legacy showed). Tags, top to bottom: the
 * semaphore with its installments, the visit's status (pending, paid, missed, paid off) and the
 * frequency. "Pago" / "No pago" are always there; a paid-off loan adds "Renovar" (COLL-24).
 */
export function CollectionCard({ item, t }: { item: CollectionItem; t: Messages }) {
  const text = t.collections.card;
  const customer = item.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "-";
  const cancelled = item.collectionStatus === "cancelled";
  const status = statusTag(item, t);
  const semaphore = cancelled ? null : semaphoreTag(item, t);
  const frequency: TagProps = { label: t.common.frequency[item.frequency], icon: "calendar_today" };

  return (
    <Link href={{ pathname: "/sales/[id]", params: { id: item.id } }} asChild>
      <SellCard
        name={name}
        alias={customer?.alias}
        // COLL-21: the loan's id (legacy), not the customer's.
        subtitle={text.loanId(item.consecutive === null ? "-" : String(item.consecutive))}
        tag={semaphore ?? status}
        moreTags={semaphore ? [status, frequency] : [frequency]}
        leading={<IconState {...stateLook(item)} />}
        compact
        accessibilityLabel={text.view(name)}
        actions={
          // "Renovar" goes on its own line under the two buttons, which keep their half each.
          <View style={styles.actions}>
            <View style={styles.row}>
              <Link href={{ pathname: "/collections/pay", params: { saleId: item.id } }} asChild>
                <Button label={text.pay} icon="local_atm" flex />
              </Link>
              <Link href={{ pathname: "/collections/unpay", params: { saleId: item.id } }} asChild>
                <Button label={text.unpay} icon="close" variant="secondary" flex />
              </Link>
            </View>
            {cancelled && customer && (
              <Link href={{ pathname: "/sales/new", params: { customerId: customer.id } }} asChild>
                <Button label={text.renew} icon="autorenew" variant="secondary" fullWidth />
              </Link>
            )}
          </View>
        }
      >
        <DataRow icon="attach_money" label={text.installmentValue} value={formatMoney(installmentValue(item.total, item.installments))} />
        <DataRow
          icon="event_note"
          label={text.pendingInstallments}
          value={text.pendingOfTotal(formatNumber(item.pendingInstallments, 2), item.installments)}
        />
        {/* Figma shows the interest as money (what the loan costs), not the rate. */}
        <DataRow icon="finance_mode" label={text.interest} value={formatMoney(item.total - item.amount)} />
        {/* COLL-21: what it paid in this cash. */}
        <DataRow icon="local_atm" label={text.paid} value={item.paidInCash > 0 ? formatMoney(item.paidInCash) : "-"} />
        <DataRow icon="money_bag" label={text.balance} value={formatMoney(item.total - item.paid)} />
      </SellCard>
    </Link>
  );
}

/**
 * The tile before the name (Figma "icon-state"): always the semaphore, so a loan visited today keeps its
 * arrears (legacy showed both chips); without one (no calendar), how the visit ended. Paid off: a check.
 */
function stateLook(item: CollectionItem): Pick<IconStateProps, "icon" | "tone"> {
  if (item.collectionStatus === "cancelled") return { icon: "check", tone: "success" };
  if (item.semaphore) return SEMAPHORE_LOOK[item.semaphore.status];
  switch (item.collectionStatus) {
    case "paid":
      return { icon: "attach_money", tone: "success" };
    case "unpaid":
      return { icon: "close", tone: "error" };
    default:
      return { icon: "event_note", tone: "neutral" };
  }
}

/** COLL-22: the visit's state. */
function statusTag(item: CollectionItem, t: Messages): TagProps {
  const label = t.collections.status[item.collectionStatus];
  switch (item.collectionStatus) {
    case "cancelled":
      return { label, tone: "success", icon: "check" };
    case "paid":
      return { label, tone: "success", icon: "attach_money" };
    case "unpaid":
      return { label, tone: "error", icon: "close" };
    case "pending":
      return { label, tone: "info" };
  }
}

/** The semaphore with its installments ahead or behind, without the sign, in every state (legacy's chip; Figma draws "En mora (2)"). */
function semaphoreTag(item: CollectionItem, t: Messages): TagProps | null {
  if (item.semaphore === null) return null;
  return {
    label: `${t.sales.semaphore[item.semaphore.status]} (${Math.abs(item.semaphore.diff)})`,
    tone: SEMAPHORE_LOOK[item.semaphore.status].tone,
  };
}

const styles = themed((theme) =>
  StyleSheet.create({
    actions: {
      flex: 1,
      gap: theme.spacing.sm,
    },
    row: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
  }),
);

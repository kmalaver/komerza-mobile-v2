import { Link } from "expo-router";

import { Button, DataRow, IconState, SellCard, type IconStateProps, type TagProps } from "@/components/ui";
import { SEMAPHORE_LOOK } from "@/features/sales/sale-look";
import { customerCode, installmentValue, lateInstallments } from "@/features/sales/sales.logic";
import type { Messages } from "@/shared/i18n";
import { formatMoney, formatNumber } from "@/shared/i18n/format";

import type { CollectionItem } from "./collections.types";

/**
 * A loan of the route (COLL-21..24, Figma "Recaudos"). A pending loan wears its
 * semaphore as the tag; one already visited or paid off, its collection status.
 * "Pago" / "No pago" are always there; "Renovar" replaces them once paid off.
 */
export function CollectionCard({ item, t }: { item: CollectionItem; t: Messages }) {
  const text = t.collections.card;
  const customer = item.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "-";
  const cancelled = item.collectionStatus === "cancelled";

  return (
    <Link href={{ pathname: "/sales/[id]", params: { id: item.id } }} asChild>
      <SellCard
        name={name}
        alias={customer?.alias}
        subtitle={customer ? text.customerId(customerCode(customer)) : undefined}
        tag={cardTag(item, t)}
        secondaryTag={{ label: t.common.frequency[item.frequency], icon: "calendar_today" }}
        leading={<IconState {...stateLook(item)} />}
        compact
        accessibilityLabel={text.view(name)}
        actions={
          cancelled ? (
            customer && (
              <Link href={{ pathname: "/sales/new", params: { customerId: customer.id } }} asChild>
                <Button label={text.renew} icon="autorenew" variant="secondary" flex />
              </Link>
            )
          ) : (
            <>
              <Link href={{ pathname: "/collections/pay", params: { saleId: item.id } }} asChild>
                <Button label={text.pay} icon="local_atm" flex />
              </Link>
              <Link href={{ pathname: "/collections/unpay", params: { saleId: item.id } }} asChild>
                <Button label={text.unpay} icon="close" variant="secondary" flex />
              </Link>
            </>
          )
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

/** The tile before the name: the semaphore for a pending loan, else how the visit ended (Figma "icon-state"). */
function stateLook(item: CollectionItem): Pick<IconStateProps, "icon" | "tone" | "accessibilityLabel"> {
  switch (item.collectionStatus) {
    case "cancelled":
      return { icon: "check", tone: "success" };
    case "paid":
      return { icon: "attach_money", tone: "success" };
    case "unpaid":
      return { icon: "close", tone: "error" };
    case "pending":
      return item.semaphore ? SEMAPHORE_LOOK[item.semaphore.status] : { icon: "event_note", tone: "neutral" };
  }
}

/** COLL-22 (pending = the semaphore, as in Figma: "Adelantado", "En mora (2)"). */
function cardTag(item: CollectionItem, t: Messages): TagProps {
  const label = t.collections.status[item.collectionStatus];
  switch (item.collectionStatus) {
    case "cancelled":
      return { label, tone: "success", icon: "check" };
    case "paid":
      return { label, tone: "success", icon: "attach_money" };
    case "unpaid":
      return { label, tone: "error", icon: "close" };
    case "pending": {
      if (item.semaphore === null) return { label, tone: "info" };
      const semaphoreLabel = t.sales.semaphore[item.semaphore.status];
      return {
        // Figma: only "En mora" carries the count; "Al día" with one installment behind stays plain.
        label: item.semaphore.status === "late" ? `${semaphoreLabel} (${lateInstallments(item.semaphore)})` : semaphoreLabel,
        tone: SEMAPHORE_LOOK[item.semaphore.status].tone,
      };
    }
  }
}

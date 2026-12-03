import { Link } from "expo-router";

import { Button, DataRow, IconState, SellCard } from "@/components/ui";
import type { Messages } from "@/shared/i18n";
import { formatMoney, formatNumber } from "@/shared/i18n/format";

import { SEMAPHORE_LOOK, saleStatusTag } from "./sale-look";
import { customerCode, installmentValue } from "./sales.logic";
import type { SaleListItem } from "./sales.types";

/**
 * A loan of the open cash (SALE-15..21, Figma "sell-card"). The card opens the
 * detail; "Editar" while it has no payments, "Pagar" while it's active
 * (`showActions={false}` leaves only the card, e.g. in a customer's history).
 */
export function SaleCard({ sale, t, showActions = true }: { sale: SaleListItem; t: Messages; showActions?: boolean }) {
  const text = t.sales.card;
  const customer = sale.customer;
  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "-";
  const semaphore = sale.semaphore;

  return (
    <Link href={{ pathname: "/sales/[id]", params: { id: sale.id } }} asChild>
      <SellCard
        name={name}
        alias={customer?.alias}
        subtitle={customer ? text.customerId(customerCode(customer)) : undefined}
        tag={saleStatusTag(sale.status, t)}
        accessibilityLabel={text.view(name)}
        actions={
          showActions && (sale.editable || sale.status === "active") ? (
            <>
              {sale.editable && (
                <Link href={{ pathname: "/sales/[id]/edit", params: { id: sale.id } }} asChild>
                  <Button label={text.edit} icon="edit" variant="secondary" flex />
                </Link>
              )}
              {/* SALE-19: only while active. TODO(collections): the pay screen. */}
              {sale.status === "active" && (
                <Link href={{ pathname: "/collections/pay", params: { saleId: sale.id } }} asChild>
                  <Button label={text.pay} icon="local_atm" flex />
                </Link>
              )}
            </>
          ) : undefined
        }
      >
        <DataRow icon="price_change" label={text.saleId} value={sale.consecutive === null ? "-" : String(sale.consecutive)} />
        <DataRow icon="finance_mode" label={text.interest} value={`${formatNumber(sale.interestRate, 1)}%`} />
        <DataRow icon="attach_money" label={text.installmentValue} value={formatMoney(installmentValue(sale.total, sale.installments))} />
        <DataRow icon="calendar_clock" label={text.frequency} value={t.common.frequency[sale.frequency]} />
        <DataRow icon="event_note" label={text.installments} value={String(sale.installments)} />
        <DataRow icon="local_atm" label={text.paid} value={sale.paid > 0 ? formatMoney(sale.paid) : "-"} />
        <DataRow icon="money_bag" label={text.balance} value={formatMoney(sale.total - sale.paid)} />
        {semaphore !== null && (
          <DataRow
            leading={
              <IconState
                size="sm"
                {...SEMAPHORE_LOOK[semaphore.status]}
                accessibilityLabel={t.sales.semaphore[semaphore.status]}
              />
            }
            label={t.sales.semaphore[semaphore.status]}
            // SALE-20: installments ahead or behind, without the sign.
            value={String(Math.abs(semaphore.diff))}
          />
        )}
        <DataRow strong label={text.amount} value={formatMoney(sale.amount)} />
      </SellCard>
    </Link>
  );
}

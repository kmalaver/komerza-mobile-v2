import { router } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { EmptyState } from "@/components/ui";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { SaleForm } from "./sale-form";
import { useCustomer, useCustomerLoanState, useSale, useSalesUnit } from "./sales.queries";

/**
 * New loan for a client (SALE-23: the form starts once the unit, the client
 * and their loans are read, so its defaults are right from the first render).
 * Renewals land here too: `is_renewal` is worked out on save (SALE-48).
 */
export function NewSaleScreen({ customerId }: { customerId: string }) {
  const t = useT();
  const unit = useSalesUnit();
  const customer = useCustomer(customerId);
  const loanState = useCustomerLoanState(customerId);

  if (unit.isPending || customer.isPending || loanState.isPending) return <Loading />;
  if (unit.isError || customer.isError || loanState.isError) {
    return (
      <Message
        title={t.sales.customers.loadError}
        action={{
          label: t.sales.list.retry,
          onPress: () => {
            void unit.refetch();
            void customer.refetch();
            void loanState.refetch();
          },
        }}
        icon="warning"
      />
    );
  }
  if (!customer.data || !unit.data) return <Message title={t.sales.customers.notFound} />;
  return <SaleForm mode="create" customer={customer.data} unit={unit.data} loanState={loanState.data} />;
}

/** Edit a loan without payments (SALE-85: with payments it can't be edited). */
export function EditSaleScreen({ id }: { id: string }) {
  const t = useT();
  const unit = useSalesUnit();
  const sale = useSale(id);

  if (unit.isPending || sale.isPending) return <Loading />;
  if (unit.isError || sale.isError) {
    return (
      <Message
        icon="warning"
        title={t.sales.list.loadError}
        action={{
          label: t.sales.list.retry,
          onPress: () => {
            void unit.refetch();
            void sale.refetch();
          },
        }}
      />
    );
  }
  if (!sale.data || !unit.data || !sale.data.customer) {
    return <Message title={t.sales.detail.notFound} message={t.sales.detail.notFoundHint} />;
  }
  if (!sale.data.editable) return <Message icon="lock" title={t.sales.form.editLocked} />;
  return <SaleForm mode="edit" customer={sale.data.customer} unit={unit.data} sale={sale.data} />;
}

function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={theme.colors.icon.muted} />
    </View>
  );
}

function Message({
  title,
  message,
  icon,
  action,
}: {
  title: string;
  message?: string;
  icon?: "warning" | "lock";
  action?: { label: string; onPress: () => void };
}) {
  const t = useT();
  return (
    <View style={styles.center}>
      <EmptyState
        icon={icon}
        title={title}
        message={message}
        action={action ?? { label: t.sales.detail.back, onPress: () => router.back() }}
      />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.md,
      backgroundColor: theme.colors.surface.default,
    },
  }),
);

import { StyleSheet, View } from "react-native";

import { Button, Checkbox, Text } from "@/components/ui";
import { Sheet } from "@/components/ui/sheet";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { toggle } from "./collections.logic";
import { COLLECTION_STATUSES, type CollectionCounts, type CollectionFilters } from "./collections.types";
import { PAYMENT_FREQUENCIES } from "@/features/sales/sales.types";

/**
 * Figma "Filtros": status and frequency checkboxes, plus "No programados"
 * (COLL-13..19, not in Figma). Each tap applies at once; "Filtrar" closes.
 */
export function CollectionFiltersSheet({
  visible,
  filters,
  counts,
  onChange,
  onClose,
}: {
  visible: boolean;
  filters: CollectionFilters;
  counts: CollectionCounts | undefined;
  onChange: (filters: CollectionFilters) => void;
  onClose: () => void;
}) {
  const t = useT();
  const text = t.collections.filters;
  return (
    <Sheet isPresented={visible} onDismiss={onClose} title={text.title}>
      <View style={styles.content}>
        <Text variant="label" weight="bold">
          {text.status}
        </Text>
        {COLLECTION_STATUSES.map((status) => (
          <Checkbox
            key={status}
            label={t.collections.status[status]}
            count={counts?.statuses[status]}
            checked={filters.statuses.includes(status)}
            onCheckedChange={() => onChange({ ...filters, statuses: toggle(filters.statuses, status) })}
          />
        ))}
        <Text variant="label" weight="bold">
          {text.frequency}
        </Text>
        {PAYMENT_FREQUENCIES.map((frequency) => (
          <Checkbox
            key={frequency}
            label={t.common.frequency[frequency]}
            count={counts?.frequencies[frequency]}
            checked={filters.frequencies.includes(frequency)}
            onCheckedChange={() => onChange({ ...filters, frequencies: toggle(filters.frequencies, frequency) })}
          />
        ))}
        <Checkbox
          label={text.unscheduled}
          count={counts?.unscheduled}
          checked={filters.unscheduled}
          onCheckedChange={(unscheduled) => onChange({ ...filters, unscheduled })}
        />
        <Button label={text.apply} fullWidth onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    content: {
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.md,
    },
  }),
);

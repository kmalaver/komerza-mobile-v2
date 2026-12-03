import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { formatDateTime, formatMoney, formatNumber } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";

import type { CashSummary } from "./cash.types";

/** Figma "Grafica": 99px donut with a 12px ring, 12px legend dots. */
const DONUT_SIZE = 99;
const RING_WIDTH = 12;
const RING_RADIUS = (DONUT_SIZE - RING_WIDTH) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const DOT_SIZE = 12;
/** Shown instead of amounts while hidden (Figma). */
const HIDDEN_AMOUNT = "$***";

/**
 * Home's cash card: the open cash's amounts (hidden until the eye is tapped),
 * when they were computed (`updatedAt`, ms), the collection progress and the
 * way to close the cash.
 */
export function CashSummaryCard({ summary, updatedAt }: { summary: CashSummary; updatedAt: number }) {
  const t = useT();
  const text = t.home.cash;
  const [showAmounts, setShowAmounts] = useState(false);
  const amount = (value: number) => (showAmounts ? formatMoney(value) : HIDDEN_AMOUNT);

  const legend = [
    { label: text.current, value: summary.currentAmount, color: theme.colors.chart.currentCash },
    { label: text.initial, value: summary.initialAmount, color: theme.colors.chart.initialCash },
    { label: text.collected, value: summary.collectedAmount, color: theme.colors.chart.collected },
    { label: text.expected, value: summary.expectedCollection, color: theme.colors.chart.expected },
  ];

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.title}>
          <Text variant="bodyLarge" numberOfLines={1}>
            {text.title}
          </Text>
          <Pressable
            onPress={() => {
              haptics.selection();
              setShowAmounts(!showAmounts);
            }}
            hitSlop={theme.sizes.hitSlop}
            role="switch"
            accessibilityLabel={showAmounts ? text.hideAmounts : text.showAmounts}
            accessibilityState={{ checked: showAmounts }}
          >
            <Icon name={showAmounts ? "visibility_off" : "visibility"} size="md" color="contrast" />
          </Pressable>
        </View>
        <Text variant="bodySmall" color="muted" numberOfLines={1}>
          {formatDateTime(new Date(updatedAt))}
        </Text>
      </View>
      <View style={styles.chart}>
        <View style={styles.legend}>
          {legend.map((item) => (
            <View key={item.label} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text variant="bodyXSmall">
                {item.label}: {amount(item.value)}
              </Text>
            </View>
          ))}
        </View>
        <Donut progress={summary.progress} label={text.progress} />
      </View>
      <Link href="/cash/close" asChild>
        <Button label={text.close} icon="point_of_sale" fullWidth />
      </Link>
    </Card>
  );
}

/** Collection progress; the ring stops at 100 % while the number can go past it. */
function Donut({ progress, label }: { progress: number; label: string }) {
  const percent = `${formatNumber(progress * 100, 1)}%`;
  const filled = Math.min(Math.max(progress, 0), 1) * RING_LENGTH;

  return (
    <View style={styles.donut} accessible accessibilityLabel={`${label} ${percent}`}>
      <Svg width={DONUT_SIZE} height={DONUT_SIZE} style={StyleSheet.absoluteFill}>
        <Circle
          cx={DONUT_SIZE / 2}
          cy={DONUT_SIZE / 2}
          r={RING_RADIUS}
          stroke={theme.colors.chart.track}
          strokeWidth={RING_WIDTH}
          fill="none"
        />
        {filled > 0 && (
          <Circle
            cx={DONUT_SIZE / 2}
            cy={DONUT_SIZE / 2}
            r={RING_RADIUS}
            stroke={theme.colors.chart.expected}
            strokeWidth={RING_WIDTH}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${RING_LENGTH}`}
            fill="none"
            // Starts at the top and runs clockwise.
            transform={`rotate(-90 ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}
          />
        )}
      </Svg>
      <Text variant="bodyLarge" weight="bold">
        {percent}
      </Text>
      <Text variant="bodySmall">{label}</Text>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    title: {
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm2,
    },
    chart: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    legend: {
      flexShrink: 1,
      gap: theme.spacing.sm,
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    dot: {
      width: DOT_SIZE,
      height: DOT_SIZE,
      borderRadius: theme.radius.full,
    },
    donut: {
      width: DONUT_SIZE,
      height: DONUT_SIZE,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);

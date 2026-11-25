import { BottomSheet, RNHostView, type SnapPoint } from "@expo/ui";
import { LegendList } from "@legendapp/list/react-native";
import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { useImperativeHandle, useState, type ReactNode, type Ref } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  KeyboardController,
  useKeyboardState,
} from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { theme, themed } from "@/shared/theme";

import { fieldColors, fieldStyles, Input } from "./input";

/** Same shape as komerza-front's ComboboxItem, so API data can be passed as is. */
export type SelectItem = {
  id: string | number;
  name: string;
};

/** Same shape as a TextInput's `focus()`, so React Hook Form can focus a Select like any input. */
export type SelectHandle = {
  /** Opens the sheet (nothing while disabled). */
  focus: () => void;
};

export type SelectProps<T extends SelectItem> = {
  ref?: Ref<SelectHandle>;
  items?: readonly T[];
  value?: T["id"] | null;
  onValueChange?: (value: T["id"] | null) => void;
  placeholder?: string;
  /** Heading of the sheet, usually the field's label. */
  title?: string;
  loading?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  /** Shows a "Clear" action in the sheet while something is selected. */
  clearable?: boolean;
  /** Custom row content, also used for the selected value in the trigger. */
  itemRender?: (item: T) => ReactNode;
  /**
   * Shows a search box above the list. Defaults to on when there are more
   * than SEARCH_THRESHOLD items.
   */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Called when the sheet opens or closes (FormSelect uses it for touched/blur). */
  onOpenChange?: (isOpen: boolean) => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

const ROW_HEIGHT = 52;
/** The sheet sizes to its rows, up to this share of the screen; then the list scrolls. */
const MAX_LIST_HEIGHT_RATIO = 0.6;
const SHEET_BOTTOM_PADDING = theme.spacing.lg;
/** Above this many items the search box shows by default. */
const SEARCH_THRESHOLD = 10;
/**
 * Searchable sheets open at full height: the native sheet doesn't move up for
 * the keyboard, so in a shorter sheet the keyboard would cover the search box.
 */
const SEARCHABLE_SNAP_POINTS: SnapPoint[] = ["full"];

/**
 * Field-styled trigger that opens a bottom sheet with the options. Knows
 * nothing about forms; inside a form use FormSelect.
 *
 * API mirrors komerza-front's Combobox: `items` of `{ id, name }`, `value` is
 * the selected id, `onValueChange` receives the id (or null when cleared).
 */
export function Select<T extends SelectItem>({
  ref,
  items = [],
  value,
  onValueChange,
  placeholder = "Select…",
  title,
  loading = false,
  disabled = false,
  invalid = false,
  clearable = false,
  itemRender,
  searchable: searchableProp,
  searchPlaceholder = "Search",
  onOpenChange,
  accessibilityLabel,
  accessibilityHint,
}: SelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchable = searchableProp ?? items.length > SEARCH_THRESHOLD;
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardState((state) =>
    state.isVisible ? state.height : 0,
  );
  const { bottom: bottomInset } = useSafeAreaInsets();
  // The keyboard height is measured from the screen bottom, but the sheet's
  // content already ends above the system bar inset and its own bottom
  // padding, so only the rest needs a spacer.
  const keyboardSpacer = Math.max(0, keyboardHeight - bottomInset - SHEET_BOTTOM_PADDING);

  const selectedItem =
    value == null ? undefined : items.find((item) => item.id === value);
  const visibleItems = searchable ? filterItems(items, query) : items;
  const selectedIndex =
    value == null ? -1 : visibleItems.findIndex((item) => item.id === value);

  // Only for the content-sized (non-searchable) sheet; the searchable one is
  // full height and the list fills what's left.
  const listHeight = Math.min(
    items.length * ROW_HEIGHT,
    windowHeight * MAX_LIST_HEIGHT_RATIO,
  );

  const open = async () => {
    // Taps on the trigger keep the keyboard up (keyboardShouldPersistTaps).
    // Wait until it's gone: hiding it while the sheet animates in makes the
    // keyboard, the sheet and the scroll view behind them all jump at once.
    if (KeyboardController.isVisible()) await KeyboardController.dismiss();
    setIsOpen(true);
    onOpenChange?.(true);
  };

  const close = () => {
    setIsOpen(false);
    // Next time it opens with the full list.
    setQuery("");
    onOpenChange?.(false);
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (!disabled) open();
    },
  }));

  const choose = (id: T["id"] | null) => {
    Haptics.selectionAsync();
    onValueChange?.(id);
    close();
  };

  return (
    <>
      <Pressable
        onPress={open}
        disabled={disabled}
        role="combobox"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityValue={{ text: selectedItem?.name ?? placeholder }}
        accessibilityState={{ expanded: isOpen, disabled }}
        style={[
          fieldStyles.box,
          styles.trigger,
          isOpen && fieldStyles.focused,
          invalid && fieldStyles.invalid,
          disabled && fieldStyles.disabled,
        ]}
      >
        <View style={styles.triggerValue}>
          {selectedItem === undefined ? (
            <Text
              numberOfLines={1}
              style={[fieldStyles.text, styles.placeholder]}
            >
              {placeholder}
            </Text>
          ) : itemRender ? (
            itemRender(selectedItem)
          ) : (
            <Text
              numberOfLines={1}
              style={[fieldStyles.text, disabled && styles.disabledText]}
            >
              {selectedItem.name}
            </Text>
          )}
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={theme.color.muted} />
        ) : (
          <SymbolView
            name={{ ios: "chevron.up.chevron.down", android: "unfold_more" }}
            size={16}
            tintColor={theme.color.muted}
          />
        )}
      </Pressable>

      <BottomSheet
        isPresented={isOpen}
        onDismiss={close}
        contentPadding={0}
        snapPoints={searchable ? SEARCHABLE_SNAP_POINTS : undefined}
        // Otherwise each platform paints its own sheet color, which follows the
        // device's dark mode rather than the app's theme.
        containerColor={theme.color.surface}
      >
        {/* matchContents can't change after mount, hence the key. Full-height
            sheet: fill it. Content-sized sheet: grow with the rows. */}
        <RNHostView
          key={searchable ? "full" : "fit"}
          matchContents={searchable ? false : { vertical: true }}
        >
          <View style={[styles.sheet, searchable && styles.sheetFull]}>
            {(title !== undefined ||
              (clearable && selectedItem !== undefined)) && (
              <View style={styles.sheetHeader}>
                <Text
                  style={styles.sheetTitle}
                  role="heading"
                  numberOfLines={1}
                >
                  {title}
                </Text>
                {clearable && selectedItem !== undefined && (
                  <Pressable
                    onPress={() => choose(null)}
                    hitSlop={12}
                    role="button"
                  >
                    <Text style={styles.clear}>Clear</Text>
                  </Pressable>
                )}
              </View>
            )}

            {searchable && items.length > 0 && (
              <View style={styles.search}>
                {/* Not autofocused: the keyboard would cover half the list. */}
                <Input
                  value={query}
                  onChangeText={setQuery}
                  placeholder={searchPlaceholder}
                  accessibilityLabel={searchPlaceholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                  clearButtonMode="while-editing"
                />
              </View>
            )}

            {items.length === 0 ? (
              <View style={styles.empty}>
                {loading ? (
                  <ActivityIndicator color={theme.color.muted} />
                ) : (
                  <Text style={styles.emptyText}>No options available.</Text>
                )}
              </View>
            ) : visibleItems.length === 0 ? (
              <View style={[styles.empty, styles.fill]}>
                <Text style={styles.emptyText}>
                  No results for “{query.trim()}”.
                </Text>
              </View>
            ) : (
              <LegendList
                data={visibleItems}
                keyExtractor={(item) => String(item.id)}
                getFixedItemSize={() => ROW_HEIGHT}
                estimatedItemSize={ROW_HEIGHT}
                recycleItems
                extraData={value}
                initialScrollIndex={
                  selectedIndex === -1 ? undefined : selectedIndex
                }
                // Scroll the list first; dragging past its top moves the sheet.
                nestedScrollEnabled
                // With the keyboard up, a tap on a row selects it right away and
                // scrolling keeps the keyboard open.
                keyboardShouldPersistTaps="handled"
                style={searchable ? styles.fill : { height: listHeight }}
                renderItem={({ item }) => (
                  <SelectRow
                    item={item}
                    isSelected={item.id === value}
                    onPress={() => choose(item.id)}
                    itemRender={itemRender}
                  />
                )}
              />
            )}

            {/* Keeps the end of the list reachable above the keyboard. */}
            {searchable && <View style={{ height: keyboardSpacer }} />}
          </View>
        </RNHostView>
      </BottomSheet>
    </>
  );
}

function SelectRow<T extends SelectItem>({
  item,
  isSelected,
  onPress,
  itemRender,
}: {
  item: T;
  isSelected: boolean;
  onPress: () => void;
  itemRender?: (item: T) => ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      role="radio"
      accessibilityState={{ selected: isSelected }}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowContent}>
        {itemRender ? (
          itemRender(item)
        ) : (
          <Text
            numberOfLines={1}
            style={[styles.rowText, isSelected && styles.rowTextSelected]}
          >
            {item.name}
          </Text>
        )}
      </View>
      {isSelected && (
        <SymbolView
          name={{ ios: "checkmark", android: "check" }}
          size={18}
          tintColor={theme.color.primary}
        />
      )}
    </Pressable>
  );
}

/** Lowercase, without accents: "Medellín" → "medellin", so typing without accents still matches. */
function normalizeText(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function filterItems<T extends SelectItem>(
  items: readonly T[],
  query: string,
): readonly T[] {
  const needle = normalizeText(query);
  if (needle === "") return items;
  return items.filter((item) => normalizeText(item.name).includes(needle));
}

const RIPPLE = { color: "rgba(0, 0, 0, 0.08)" };

const styles = themed((theme) =>
  StyleSheet.create({
    trigger: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    triggerValue: {
      flex: 1,
    },
    placeholder: {
      color: fieldColors.placeholder,
    },
    disabledText: {
      color: theme.color.muted,
    },
    sheet: {
      paddingBottom: SHEET_BOTTOM_PADDING,
      // containerColor needs iOS 16.4+; below that at least the content matches.
      backgroundColor: theme.color.surface,
    },
    sheetFull: {
      flex: 1,
    },
    fill: {
      flex: 1,
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    search: {
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
    },
    sheetTitle: {
      flexShrink: 1,
      fontSize: 17,
      fontWeight: "600",
      color: theme.color.foreground,
    },
    clear: {
      fontSize: 17,
      color: theme.color.primary,
    },
    row: {
      height: ROW_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
    },
    rowPressed: {
      backgroundColor: theme.color.background,
    },
    rowContent: {
      flex: 1,
    },
    rowText: {
      fontSize: 17,
      color: theme.color.foreground,
    },
    rowTextSelected: {
      fontWeight: "600",
    },
    empty: {
      minHeight: ROW_HEIGHT * 2,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.md,
    },
    emptyText: {
      fontSize: 15,
      color: theme.color.muted,
    },
  }),
);

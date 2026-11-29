import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import dayjs from "dayjs";
import * as Haptics from "expo-haptics";
import { useImperativeHandle, useState, type Ref } from "react";
import { Platform, StyleSheet, View } from "react-native";

import { theme, themed } from "@/shared/theme";

import { FieldTrigger, type FieldHandle } from "./field-trigger";
import { dismissKeyboard, Sheet, SheetHeaderButton } from "./sheet";

/** Dates travel as "YYYY-MM-DD": a calendar day, with no time zone to shift it. */
const ISO_DATE_FORMAT = "YYYY-MM-DD";

export type DatePickerProps = {
  ref?: Ref<FieldHandle>;
  /** "YYYY-MM-DD". */
  value?: string | null;
  /** Receives "YYYY-MM-DD", or null when cleared. */
  onValueChange?: (value: string | null) => void;
  /** Earliest selectable day, "YYYY-MM-DD" (inclusive). */
  minDate?: string;
  /** Latest selectable day, "YYYY-MM-DD" (inclusive). */
  maxDate?: string;
  /**
   * BCP 47 tag (e.g. "es-CO") for the value shown in the field and the iOS
   * calendar. The Android dialog always follows the device language.
   * Defaults to the device locale.
   */
  locale?: string;
  placeholder?: string;
  /** Heading of the iOS sheet, usually the field's label. */
  title?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Shows a clear button in the field while a date is set. */
  clearable?: boolean;
  doneLabel?: string;
  /** Android dialog only; on iOS swiping the sheet down cancels. */
  cancelLabel?: string;
  clearLabel?: string;
  /** Called when the picker opens or closes (FormDatePicker uses it for touched/blur). */
  onOpenChange?: (isOpen: boolean) => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/**
 * Field-styled trigger that opens the native date picker: the calendar in a
 * bottom sheet on iOS, the Material 3 dialog on Android. Days outside
 * `minDate`–`maxDate` can't be picked. Knows nothing about forms; inside a
 * form use FormDatePicker.
 */
export function DatePicker({
  ref,
  value,
  onValueChange,
  minDate,
  maxDate,
  locale,
  placeholder = "Select a date",
  title,
  disabled = false,
  invalid = false,
  clearable = false,
  doneLabel = "Done",
  cancelLabel = "Cancel",
  clearLabel = "Clear",
  onOpenChange,
  accessibilityLabel,
  accessibilityHint,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  // iOS only: the day highlighted in the calendar, committed with Done.
  const [draft, setDraft] = useState(() => new Date());

  const selected = parseIsoDate(value);
  const min = parseIsoDate(minDate);
  const max = parseIsoDate(maxDate);
  // The pickers need a day to show: the value, else today kept within range.
  const initial = selected ?? clampDate(dayjs().startOf("day").toDate(), min, max);

  const open = async () => {
    await dismissKeyboard();
    setDraft(initial);
    setIsOpen(true);
    onOpenChange?.(true);
  };

  const close = () => {
    setIsOpen(false);
    onOpenChange?.(false);
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (!disabled) open();
    },
  }));

  const commit = (date: Date) => {
    Haptics.selectionAsync();
    onValueChange?.(dayjs(date).format(ISO_DATE_FORMAT));
    close();
  };

  return (
    <>
      <FieldTrigger
        onPress={open}
        role="button"
        valueText={selected && formatDate(selected, locale)}
        placeholder={placeholder}
        icon={{ ios: "calendar", android: "calendar_today" }}
        isOpen={isOpen}
        invalid={invalid}
        disabled={disabled}
        onClear={clearable ? () => onValueChange?.(null) : undefined}
        clearLabel={clearLabel}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
      />

      {Platform.OS === "ios" ? (
        // A Done button instead of committing on tap: switching month or year
        // in the calendar also changes the selection.
        <Sheet
          isPresented={isOpen}
          onDismiss={close}
          title={title}
          headerActions={
            <SheetHeaderButton
              label={doneLabel}
              emphasized
              onPress={() => commit(draft)}
            />
          }
        >
          <View style={styles.calendar}>
            <DateTimePicker
              value={draft}
              onValueChange={(_, date) => setDraft(date)}
              display="inline"
              minimumDate={min}
              maximumDate={max}
              locale={locale && toAppleLocale(locale)}
              accentColor={theme.color.primary}
              // The app's theme is light only; otherwise the calendar follows
              // the device's dark mode on top of a light sheet.
              themeVariant="light"
            />
          </View>
        </Sheet>
      ) : (
        isOpen && (
          // Opens on mount; unmounted again once confirmed or dismissed.
          <DateTimePicker
            value={initial}
            onValueChange={(_, date) => commit(date)}
            onDismiss={close}
            presentation="dialog"
            minimumDate={min}
            maximumDate={max}
            accentColor={theme.color.primary}
            themeVariant="light"
            positiveButton={{ label: doneLabel }}
            negativeButton={{ label: cancelLabel }}
          />
        )
      )}
    </>
  );
}

/** "YYYY-MM-DD" → local midnight of that day; undefined when missing or invalid. */
function parseIsoDate(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  // dayjs reads a date-only ISO string as local time (unlike `new Date()`, which reads UTC).
  const date = dayjs(value);
  return date.isValid() ? date.toDate() : undefined;
}

function clampDate(date: Date, min: Date | undefined, max: Date | undefined) {
  if (min && date < min) return min;
  if (max && date > max) return max;
  return date;
}

/**
 * One formatter per locale: they're slow to create, especially on Android,
 * where Hermes builds them through Java.
 */
const dateFormatters = new Map<string | undefined, Intl.DateTimeFormat>();

function formatDate(date: Date, locale: string | undefined) {
  let formatter = dateFormatters.get(locale);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
    dateFormatters.set(locale, formatter);
  }
  return formatter.format(date);
}

/** "es-CO" → "es_CO", the identifier format Foundation's Locale documents. */
function toAppleLocale(locale: string) {
  return locale.replace("-", "_");
}

const styles = themed((theme) =>
  StyleSheet.create({
    calendar: {
      paddingHorizontal: theme.spacing.md,
    },
  }),
);

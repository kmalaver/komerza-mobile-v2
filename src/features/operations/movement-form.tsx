import { valibotResolver } from "@hookform/resolvers/valibot";
import { router, Stack } from "expo-router";
import { useState } from "react";
import { useForm, useFormState, useWatch, type Control, type DefaultValues } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { haptics } from "@/shared/haptics";
import { FormInput } from "@/components/form/form-input";
import { FormNumberInput } from "@/components/form/form-number-input";
import { FormPhotoInput } from "@/components/form/form-photo-input";
import { FormScreen } from "@/components/form/form-screen";
import { FormSelect } from "@/components/form/form-select";
import { useDiscardGuard } from "@/components/form/use-discard-guard";
import { useFormSubmit } from "@/components/form/use-form-submit";
import {
  ActionBar,
  ActionBarLink,
  ActionBarSummary,
  Button,
  Card,
  confirm,
  Radio,
  showToast,
  Text,
} from "@/components/ui";
import { useUnit } from "@/features/unit/unit.queries";
import { useT } from "@/shared/i18n";
import { formatMoney } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

import {
  MAX_COMMENTS,
  MAX_PHOTOS,
  MovementSchema,
  type MovementFormInput,
  type MovementFormValues,
} from "./movement-schema";
import { checkExpenseLimits } from "./operations.logic";
import {
  useCreateExpenseRequest,
  useCreateMovement,
  useExpenseUsage,
  useMovementTypes,
  useUpdateMovement,
} from "./operations.queries";
import { MOVEMENT_CATEGORIES, type MovementCategory, type MovementInput, type MovementType } from "./operations.types";

type FormControl = Control<MovementFormInput, unknown, MovementFormValues>;
type SubmitKind = "save" | "request";

/** Every field but the amount starts defined, so `isDirty` has a baseline. */
const EMPTY_VALUES: DefaultValues<MovementFormInput> = { movementTypeId: "", comments: "", photos: [] };

/** Server errors for these fields would show on the field. */
const FIELDS = Object.keys(MovementSchema.entries) as (keyof MovementFormInput)[];

export type MovementFormProps =
  | { mode: "create"; category: MovementCategory }
  | {
      mode: "edit";
      category: MovementCategory;
      movementId: string;
      /** The movement's values, photos with their file ids. */
      initialValues: MovementFormInput;
      /** Its current type, kept as an option even if it's no longer active. */
      currentType: MovementType | null;
    };

/**
 * Create or edit a movement (Figma "Nuevo ingreso/retiro/gasto", "Editar").
 * On create, "Enviar a estudio" turns it into an expense request, which isn't
 * blocked by the limits: that's how an over-limit expense gets approved.
 */
export function MovementForm(props: MovementFormProps) {
  const { mode, category } = props;
  const t = useT();
  const text = t.operations.form;
  const { control, formState, handleSubmit, setError, setFocus, trigger, getValues } = useForm<
    MovementFormInput,
    unknown,
    MovementFormValues
  >({
    resolver: valibotResolver(MovementSchema),
    defaultValues: mode === "edit" ? props.initialValues : EMPTY_VALUES,
    mode: "onTouched",
  });
  const allowLeave = useDiscardGuard(control, { title: text.discardTitle });
  const types = useMovementTypes(category);
  const { mutateAsync: createMovement } = useCreateMovement();
  const { mutateAsync: updateMovement } = useUpdateMovement();
  const { mutateAsync: createRequest } = useCreateExpenseRequest();
  const [submitting, setSubmitting] = useState<SubmitKind | null>(null);

  function toInput(values: MovementFormValues): MovementInput {
    const kept = new Set(values.photos.flatMap((photo) => (photo.id ? [photo.id] : [])));
    const originalIds = mode === "edit" ? props.initialValues.photos.flatMap((photo) => (photo.id ? [photo.id] : [])) : [];
    return {
      category,
      movementTypeId: values.movementTypeId,
      amount: values.amount,
      comments: values.comments,
      newPhotos: values.photos.filter((photo) => !photo.id).map((photo) => photo.uri),
      removedFileIds: originalIds.filter((id) => !kept.has(id)),
    };
  }

  const save = useFormSubmit({
    handleSubmit,
    setError,
    fields: FIELDS,
    onSubmit: async (values) => {
      if (mode === "edit") {
        await updateMovement({ id: props.movementId, input: toInput(values) });
        showToast(t.operations.toast.updated);
      } else {
        await createMovement(toInput(values));
        showToast(t.operations.toast.created);
      }
      allowLeave();
      router.back();
    },
  });
  const request = useFormSubmit({
    handleSubmit,
    setError,
    fields: FIELDS,
    onSubmit: async (values) => {
      await createRequest(toInput(values));
      showToast(t.operations.toast.requested);
      allowLeave();
      router.back();
    },
  });

  async function run(kind: SubmitKind) {
    setSubmitting(kind);
    try {
      await (kind === "save" ? save() : request());
    } finally {
      setSubmitting(null);
    }
  }

  // OPS-24: ask before saving without photos, but only once the rest is valid.
  // Dismissing the question (back / tap outside) cancels the save.
  async function press(kind: SubmitKind) {
    if ((await trigger()) && getValues("photos").length === 0) {
      haptics.warning();
      const answer = await confirm({
        title: text.noPhotosTitle,
        description: text.noPhotosMessage,
        confirmLabel: text.addPhotos,
        cancelLabel: text.continueWithout,
      });
      if (answer === "dismiss") return;
      if (answer === "confirm") {
        setFocus("photos");
        return;
      }
    }
    await run(kind);
  }

  // The current type stays selectable on edit, even if it's no longer active.
  const items = types.data ?? [];
  const currentType = mode === "edit" ? props.currentType : null;
  const typeItems = currentType && !items.some((item) => item.id === currentType.id) ? [currentType, ...items] : items;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={mode === "create" ? { title: t.nav.titles.newMovement[category] } : {}} />
      <FormScreen control={control} errorTitle={text.saveFailed}>
        <Card style={styles.card}>
          {mode === "edit" && (
            <View style={styles.typeGroup} role="radiogroup" accessibilityLabel={text.type}>
              <Text variant="bodyMedium">{text.type}</Text>
              {/* Read-only: the server doesn't let an existing movement change direction. */}
              <View style={styles.radios}>
                {MOVEMENT_CATEGORIES.map((option) => (
                  <Radio key={option} label={t.operations.category[option]} selected={option === category} />
                ))}
              </View>
            </View>
          )}
          <FormSelect
            control={control}
            name="movementTypeId"
            label={text.description}
            placeholder={text.descriptionPlaceholder}
            items={typeItems}
            loading={types.isPending}
            description={types.isSuccess && typeItems.length === 0 ? text.noTypes : undefined}
          />
          <FormNumberInput
            control={control}
            name="amount"
            label={text.amount}
            leading={<Text color="muted">$</Text>}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus("comments")}
          />
          <FormInput
            control={control}
            name="comments"
            label={text.comments}
            multiline
            maxLength={MAX_COMMENTS}
          />
          <FormPhotoInput control={control} name="photos" label={text.photos} max={MAX_PHOTOS} />
        </Card>
      </FormScreen>
      <MovementActionBar
        control={control}
        mode={mode}
        category={category}
        originalAmount={mode === "edit" ? props.initialValues.amount : undefined}
        isDirty={formState.isDirty}
        submitting={submitting}
        onPress={press}
      />
    </View>
  );
}

/**
 * Bottom bar: the total being saved, the expense limit warnings and the
 * actions. Its own component so typing an amount re-renders only this.
 */
function MovementActionBar({
  control,
  mode,
  category,
  originalAmount,
  isDirty,
  submitting,
  onPress,
}: {
  control: FormControl;
  mode: "create" | "edit";
  category: MovementCategory;
  originalAmount: number | undefined;
  isDirty: boolean;
  submitting: SubmitKind | null;
  onPress: (kind: SubmitKind) => void;
}) {
  const t = useT();
  const text = t.operations.form;
  const amount = useWatch({ control, name: "amount" });
  const { isSubmitting } = useFormState({ control });
  const unit = useUnit();
  const usage = useExpenseUsage();

  const limits = { amount: unit.data?.dailyExpenseLimit ?? null, count: unit.data?.dailyExpenseCountLimit ?? null };
  const check =
    category === "expense" && usage.data
      ? checkExpenseLimits({ usage: usage.data, limits, amount: amount ?? 0, original: originalAmount })
      : null;
  const blocked = check !== null && (check.amountExceeded || check.countReached);

  return (
    <ActionBar>
      <ActionBarSummary label={text.total[category]} value={formatMoney(amount ?? 0)} />
      {check?.amountExceeded && (
        <Warning text={text.amountLimit(formatMoney(check.total), formatMoney(limits.amount ?? 0))} />
      )}
      {check?.countReached && <Warning text={text.countLimit(limits.count ?? 0)} />}
      <Button
        label={mode === "edit" ? text.saveChanges : text.save}
        fullWidth
        disabled={blocked || (mode === "edit" && !isDirty) || (isSubmitting && submitting !== "save")}
        loading={submitting === "save"}
        onPress={() => onPress("save")}
      />
      {mode === "create" && (
        <Button
          label={text.submitForReview}
          variant="secondary"
          fullWidth
          disabled={isSubmitting && submitting !== "request"}
          loading={submitting === "request"}
          onPress={() => onPress("request")}
        />
      )}
      <ActionBarLink label={text.cancel} disabled={isSubmitting} onPress={() => router.back()} />
    </ActionBar>
  );
}

function Warning({ text }: { text: string }) {
  return (
    <View style={styles.warning} role="alert">
      <Text variant="bodySmall" color="error">
        {text}
      </Text>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    card: {
      gap: theme.spacing.lg,
      padding: theme.spacing.lg,
    },
    typeGroup: {
      gap: theme.spacing.lg,
    },
    radios: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    warning: {
      padding: theme.spacing.sm2,
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.error,
      backgroundColor: theme.colors.state.errorSubtle,
    },
  }),
);

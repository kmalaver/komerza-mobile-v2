import { onlineManager } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";

import { ActionBar, ActionBarLink, Button, Card, Icon, Text, type IconName } from "@/components/ui";
import { countPendingChanges } from "@/features/sync/pending-changes";
import { withLockSuspended } from "@/features/lock/lock-store";
import { haptics } from "@/shared/haptics";
import { getLanguage, useT, type Messages } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { captureWithDidit } from "./didit";
import { ensureVerified, verifyNewCustomer, type FlowDeps, type GateUI, type Progress, type ResultView } from "./identity-flow";
import { refreshIdentityPolicy, useIdentityPolicy } from "./identity-policy";
import { identityRepository } from "./identity.repository";
import { identityService } from "./identity.service";
import type { Fallback, GateStatus, Moment, NewCustomerResult, Requirement, Trigger } from "./identity.types";

/*
 * Identity verification (Didit), an experiment that must stay easy to remove.
 * Everything lives in src/features/identity/ (+ the `identity` locale files);
 * the rest of the app uses it only at the lines marked `identity verification`
 * (grep for it): the app layout, the new and edit client screens, the loan
 * form, app.json / app.config.ts (Didit plugin, without-didit-biometric) and
 * jest.setup.ts. Removing it = delete those and this folder.
 */

/** Time for a native modal to finish animating (iOS can't present two at once) (IDV-11). */
const MODAL_SETTLE_MS = Platform.OS === "ios" ? 450 : 80;
/** How long "Identidad verificada" stays (IDV-26). */
const VERIFIED_SCREEN_MS = 1200;

type GateView =
  | { kind: "hidden" }
  | { kind: "progress"; step: Progress }
  | { kind: "consent"; moment: Moment; requirement: Requirement }
  | { kind: "result"; view: ResultView & { moment: Moment } }
  | { kind: "unavailable"; moment: Moment; fallback: Fallback; message?: string };

/** What the gate shows; `key` changes with every view, so each one starts fresh. */
const useGateView = create<{ view: GateView; key: number }>()(() => ({ view: { kind: "hidden" }, key: 0 }));

function show(view: GateView) {
  useGateView.setState((state) => ({ view, key: state.key + 1 }));
}

let answer: ((value: never) => void) | null = null;
let onPresent: (() => void) | undefined;
let busy = false;

function ask<T>(view: GateView): Promise<T> {
  return new Promise<T>((resolve) => {
    answer = resolve as (value: never) => void;
    show(view);
  });
}

function respond(value: unknown) {
  const resolve = answer;
  answer = null;
  resolve?.(value as never);
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const ui: GateUI = {
  async open() {
    onPresent?.();
    await delay(MODAL_SETTLE_MS);
  },
  progress: (step) => show({ kind: "progress", step }),
  askConsent: (view) => ask<boolean>({ kind: "consent", ...view }),
  async hide() {
    show({ kind: "hidden" });
    await delay(MODAL_SETTLE_MS);
  },
  async result(view) {
    if (view.kind === "verified") {
      haptics.success();
      show({ kind: "result", view });
      await delay(VERIFIED_SCREEN_MS);
      return "close";
    }
    haptics.warning();
    return ask({ kind: "result", view });
  },
  unavailable: (view) => {
    haptics.warning();
    return ask({ kind: "unavailable", ...view });
  },
  close: () => show({ kind: "hidden" }),
};

const deps: FlowDeps = {
  service: identityService,
  capture: captureWithDidit,
  isOnline: async () => onlineManager.isOnline(),
  pendingChanges: countPendingChanges,
  findCustomerIdByDocument: identityRepository.findCustomerIdByDocument,
  policy: () => useIdentityPolicy.getState().policy,
  refreshPolicy: () => refreshIdentityPolicy({ force: true }),
  language: getLanguage,
  now: () => new Date(),
  sleep: delay,
};

/** Runs one use of the gate; a second while one runs is cancelled, and a bug never leaves the advisor stuck (IDV-09/10). */
async function runGate<T>(cancelled: T, run: () => Promise<T>): Promise<T> {
  if (busy) return cancelled;
  busy = true;
  try {
    return await run();
  } catch (error) {
    console.warn("identity: gate failed", error);
    show({ kind: "hidden" });
    return cancelled;
  } finally {
    busy = false;
    onPresent = undefined;
  }
}

/**
 * The verification gate for an existing customer, when the organization asks
 * for it: after creating it or before a loan. With the feature off it
 * resolves "not_required" at once, with no network or screens.
 * `onPresent` runs right before the first screen (e.g. to close a modal).
 */
export function ensureIdentity(input: { customerId: string; trigger: Trigger }, options?: { onPresent?: () => void }): Promise<GateStatus> {
  return runGate<GateStatus>("cancelled", () => {
    onPresent = options?.onPresent;
    return ensureVerified(deps, ui, input);
  });
}

/** Verify first: looks the document up (device, then server) and verifies the new customer before it's created. */
export function verifyIdentityFirst(documentNumber: string): Promise<NewCustomerResult> {
  return runGate<NewCustomerResult>({ status: "cancelled" }, () => verifyNewCustomer(deps, ui, documentNumber));
}

/** The gate's screens, in one full-screen modal over the app. Mount once in the app layout. */
export function IdentityGate() {
  const view = useGateView((s) => s.view);
  const key = useGateView((s) => s.key);
  const insets = useSafeAreaInsets();

  // IDV-61: Android back = the secondary choice of each screen.
  function onRequestClose() {
    if (view.kind === "consent") respond(false);
    else if (view.kind === "result" && view.view.kind !== "verified") respond("close");
    else if (view.kind === "unavailable") respond(view.moment === "customer_created" ? "continue" : "cancel");
  }

  return (
    <Modal
      visible={view.kind !== "hidden"}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose}
    >
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        {view.kind === "progress" && <ProgressView step={view.step} />}
        {view.kind === "consent" && <ConsentView key={key} moment={view.moment} requirement={view.requirement} />}
        {view.kind === "result" && <ResultScreen view={view.view} />}
        {view.kind === "unavailable" && <UnavailableView moment={view.moment} fallback={view.fallback} message={view.message} />}
      </View>
    </Modal>
  );
}

function ProgressView({ step }: { step: Progress }) {
  const t = useT();
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={theme.colors.icon.contrast} />
      <Text variant="bodyLarge" color="muted" style={styles.centerText}>
        {t.identity.progress[step]}
      </Text>
    </View>
  );
}

function ConsentView({ moment, requirement }: { moment: Moment; requirement: Requirement }) {
  const t = useT();
  const text = t.identity.consent;
  // IDV-17: starts unticked on every consent view (keyed by the gate).
  const [accepted, setAccepted] = useState(false);
  // IDV-23
  const reauth = requirement.kind === "reauth";
  const checks = requirement.checks ?? "identity_and_liveness";
  const withDocument = !reauth && checks !== "liveness_only";
  const withSelfie = reauth || checks !== "identity_only";
  const secondary =
    moment === "customer_created" ? text.notNowCreation : moment === "new_customer" ? t.identity.result.cancel : text.notNow;

  return (
    <>
      <ScrollView style={styles.fill} contentContainerStyle={styles.scroll}>
        <Text variant="h2" role="heading">
          {reauth ? text.titleReauth : text.title}
        </Text>
        <Text variant="bodyLarge" color="muted">
          {reauth ? text.introReauth : text.intro[checks]}
        </Text>
        <Text variant="bodyLarge" color="muted">
          {text.why[moment]}
        </Text>
        <Card style={styles.card}>
          <Text variant="label" weight="bold">
            {text.steps.title}
          </Text>
          {withDocument && <Step icon="article_person" text={text.steps.document} />}
          {withSelfie && <Step icon="photo_camera" text={text.steps.selfie} />}
          <Step icon="check_circle" text={text.steps.tips} />
        </Card>
        <Pressable
          role="checkbox"
          accessibilityState={{ checked: accepted }}
          accessibilityLabel={text.label}
          onPress={() => {
            haptics.selection();
            setAccepted((value) => !value);
          }}
          style={[styles.card, styles.consent, accepted && styles.consentChecked]}
        >
          <View style={[styles.checkbox, accepted && styles.checkboxChecked]}>
            {accepted && <Icon name="check" size="xs" color="inverse" />}
          </View>
          <View style={styles.fill}>
            <Text variant="bodyMedium" weight="semibold">
              {text.label}
            </Text>
            <Text variant="bodySmall" color="muted">
              {text.text}
            </Text>
          </View>
        </Pressable>
      </ScrollView>
      <ActionBar tone="light">
        <Button label={text.start} fullWidth disabled={!accepted} onPress={() => respond(true)} />
        <ActionBarLink label={secondary} tone="light" onPress={() => respond(false)} />
      </ActionBar>
    </>
  );
}

function Step({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.step}>
      <Icon name={icon} size="md" color="contrast" />
      <Text variant="bodyMedium" style={styles.fill}>
        {text}
      </Text>
    </View>
  );
}

const DECLINE_REASONS = ["document_mismatch", "document_rejected", "document_expired", "liveness_failed", "face_mismatch"] as const;

function ResultScreen({ view }: { view: ResultView & { moment: Moment } }) {
  const t = useT();
  const text = t.identity.result;
  // The customer is already saved (verified after creating it): giving up keeps it unverified.
  const creation = view.moment === "customer_created";
  const giveUp = <ActionBarLink label={creation ? text.continueUnverified : text.cancel} tone="light" onPress={() => respond("close")} />;
  const retry = <Button label={text.retry} fullWidth onPress={() => respond("retry")} />;

  switch (view.kind) {
    case "verified":
      return <Message icon="check_circle" tone="success" title={text.verified.title} lines={[text.verified.body]} />;
    case "declined": {
      // IDV-29: unknown reasons show a generic text.
      const reason = DECLINE_REASONS.find((r) => r === view.reason) ?? "declined";
      return (
        <Message icon="close" tone="error" title={text.declined.title} lines={[text.declined.reasons[reason], text.declined[view.moment]]}>
          {retry}
          {giveUp}
        </Message>
      );
    }
    case "in_review": {
      const allow = view.fallback === "allow_as_presale";
      const body = creation
        ? text.inReview.customer_created
        : view.moment === "new_customer"
          ? allow
            ? text.inReview.newCustomerAllow
            : text.inReview.newCustomerBlock
          : allow
            ? text.inReview.allow
            : text.inReview.block;
      return (
        <Message icon="priority_high" tone="info" title={text.inReview.title} lines={[body]}>
          <Button label={creation || allow ? text.continue : text.understood} fullWidth onPress={() => respond("close")} />
        </Message>
      );
    }
    case "camera_denied":
      return (
        <Message icon="photo_camera" tone="warning" title={text.cameraDenied.title} lines={[text.cameraDenied.body]}>
          {retry}
          <Button
            label={text.cameraDenied.openSettings}
            variant="secondary"
            fullWidth
            onPress={() => void withLockSuspended(() => Linking.openSettings())}
          />
          {giveUp}
        </Message>
      );
    case "incomplete":
      return (
        <Message icon="warning" tone="warning" title={text.incomplete.title} lines={[text.incomplete.body, text.incomplete[view.moment]]}>
          {retry}
          {giveUp}
        </Message>
      );
  }
}

function UnavailableView({ moment, fallback, message }: { moment: Moment; fallback: Fallback; message?: string }) {
  const t = useT();
  const text = t.identity;
  const creation = moment === "customer_created";
  const allow = fallback === "allow_as_presale";
  const consequence = unavailableConsequence(text, moment, allow);
  const cancel = <ActionBarLink label={text.result.cancel} tone="light" onPress={() => respond("cancel")} />;

  // IDV-36: "continue" only at creation, or when the fallback allows an application.
  return (
    <Message icon="warning" tone="warning" title={text.unavailable.title} lines={[message || text.unavailable.body, consequence]}>
      <Button label={text.result.retry} fullWidth onPress={() => respond("retry")} />
      {creation ? (
        <ActionBarLink label={text.result.continueUnverified} tone="light" onPress={() => respond("continue")} />
      ) : allow ? (
        <>
          <Button
            label={moment === "new_customer" ? text.result.continueUnverified : text.result.continueAsApplication}
            variant="secondary"
            fullWidth
            onPress={() => respond("continue")}
          />
          {cancel}
        </>
      ) : (
        cancel
      )}
    </Message>
  );
}

function unavailableConsequence(text: Messages["identity"], moment: Moment, allow: boolean): string {
  if (moment === "customer_created") return text.unavailable.customer_created;
  if (moment === "new_customer") return allow ? text.unavailable.newCustomerAllow : text.unavailable.newCustomerBlock;
  return allow ? text.unavailable.creditAllow : text.unavailable.creditBlock;
}

function Message({
  icon,
  tone,
  title,
  lines,
  children,
}: {
  icon: IconName;
  tone: "success" | "error" | "info" | "warning";
  title: string;
  lines: string[];
  children?: ReactNode;
}) {
  return (
    <>
      <View style={styles.center}>
        <Icon name={icon} size={MESSAGE_ICON_SIZE} color={tone} />
        <Text variant="h2" role="heading" style={styles.centerText}>
          {title}
        </Text>
        {lines.map((line) => (
          <Text key={line} variant="bodyLarge" color="muted" style={styles.centerText}>
            {line}
          </Text>
        ))}
      </View>
      {children && <ActionBar tone="light">{children}</ActionBar>}
    </>
  );
}

/** Big status icon of the result screens (one-off). */
const MESSAGE_ICON_SIZE = 56;
/** Consent checkbox (one-off). */
const CHECKBOX_SIZE = 24;

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    fill: {
      flex: 1,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
    },
    centerText: {
      textAlign: "center",
    },
    scroll: {
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
    },
    card: {
      gap: theme.spacing.sm2,
      padding: theme.spacing.md,
    },
    step: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.sm2,
    },
    consent: {
      flexDirection: "row",
      alignItems: "flex-start",
      backgroundColor: theme.colors.surface.white,
      borderRadius: theme.radius.md,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.contrast,
    },
    consentChecked: {
      borderColor: theme.colors.border.brandStrong,
    },
    checkbox: {
      width: CHECKBOX_SIZE,
      height: CHECKBOX_SIZE,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.xs,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.strong,
      backgroundColor: theme.colors.surface.white,
    },
    checkboxChecked: {
      borderColor: theme.colors.text.headings,
      backgroundColor: theme.colors.text.headings,
    },
  }),
);

import { StyleSheet, useWindowDimensions, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeOutUp,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type EntryAnimationsValues,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { create } from "zustand";

import { theme, themed } from "@/shared/theme";

import { Icon } from "./icon";
import { Text } from "./text";

const VISIBLE_MS = 3000;
/** Drag past this (points) or flick faster than this (points/s) to dismiss. */
const DISMISS_DISTANCE = 48;
const DISMISS_VELOCITY = 800;
const FLY_OUT_MS = 180;

type ToastState = { id: number; message: string } | null;

const useToast = create<{ toast: ToastState }>(() => ({ toast: null }));

let timer: ReturnType<typeof setTimeout> | undefined;

function startTimer() {
  clearTimeout(timer);
  timer = setTimeout(hideToast, VISIBLE_MS);
}

function pauseTimer() {
  clearTimeout(timer);
}

function hideToast() {
  clearTimeout(timer);
  useToast.setState({ toast: null });
}

/**
 * Shows a short confirmation at the top of the screen (Figma "alert-toast"),
 * e.g. after a save. Callable from anywhere; a new one replaces the last.
 * Swipe it sideways to dismiss it early.
 */
export function showToast(message: string) {
  useToast.setState({ toast: { id: Date.now(), message } });
  startTimer();
}

/** Renders the current toast. Mount once, above the screens. */
export function ToastHost() {
  const toast = useToast((state) => state.toast);
  const insets = useSafeAreaInsets();

  if (!toast) return null;
  return (
    // The app has no root GestureHandlerRootView; the toast brings its own.
    <GestureHandlerRootView
      pointerEvents="box-none"
      style={[styles.host, { top: insets.top + theme.spacing.sm }]}
    >
      <Animated.View key={toast.id} entering={dropIn} exiting={FadeOutUp}>
        <ToastCard message={toast.message} />
      </Animated.View>
    </GestureHandlerRootView>
  );
}

function ToastCard({ message }: { message: string }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);

  const flyOut = (toX: number) => {
    "worklet";
    x.value = withTiming(toX, { duration: FLY_OUT_MS }, (finished) => {
      if (finished) scheduleOnRN(hideToast);
    });
  };

  const pan = usePanGesture({
    // Horizontal swipes only; vertical drags pass through.
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    onActivate: () => {
      scheduleOnRN(pauseTimer);
    },
    onUpdate: (e) => {
      x.value = e.translationX;
    },
    onDeactivate: (e) => {
      if (x.value < -DISMISS_DISTANCE || e.velocityX < -DISMISS_VELOCITY) {
        flyOut(-width);
      } else if (x.value > DISMISS_DISTANCE || e.velocityX > DISMISS_VELOCITY) {
        flyOut(width);
      } else {
        x.value = withTiming(0, { duration: FLY_OUT_MS });
        scheduleOnRN(startTimer);
      }
    },
  });

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(x.value), [0, width / 2], [1, 0], "clamp"),
    transform: [
      { translateX: x.value },
      { rotate: `${interpolate(x.value, [-width, width], [-8, 8])}deg` },
    ],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.toast, animatedStyle]} role="alert">
        <View style={styles.check}>
          <Icon name="check" size="sm" color="active" />
        </View>
        <Text
          variant="bodyMedium"
          weight="semibold"
          color="inverse"
          style={styles.message}
        >
          {message}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
}

/** Drops in from above, overshooting once before settling. */
function dropIn(values: EntryAnimationsValues) {
  "worklet";
  return {
    initialValues: {
      opacity: 0,
      transform: [{ translateY: -values.targetHeight - 40 }],
    },
    animations: {
      opacity: withTiming(1, { duration: 160 }),
      transform: [
        {
          translateY: withTiming(0, {
            duration: 400,
            easing: Easing.out(Easing.back(1.5)),
          }),
        },
      ],
    },
  };
}

const styles = themed((theme) =>
  StyleSheet.create({
    host: {
      position: "absolute",
      left: theme.spacing.md,
      right: theme.spacing.md,
    },
    toast: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surface.darkGray,
      boxShadow: theme.shadows.elevation4,
    },
    check: {
      width: theme.sizes.icon.lg,
      height: theme.sizes.icon.lg,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.xs,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.brand,
    },
    message: {
      flex: 1,
    },
  }),
);

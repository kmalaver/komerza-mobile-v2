import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { horizontal, isotype } from "@/components/ui/logo/logo-paths";
import { theme, themed } from "@/shared/theme";

/** Same as `imageWidth` of expo-splash-screen in app.json: the native splash tile. */
const NATIVE_TILE_SIZE = 96;
/** Final lockup: smaller tile + "Komerza." wordmark, centered on screen. */
const FINAL_TILE_SIZE = 64;
const WORDMARK_HEIGHT = 32;
const LOCKUP_GAP = 12;

// The wordmark ("Komerza.") is the horizontal logo minus its leading mark.
const WORDMARK_VIEWBOX = { x: 61, width: 308, height: 49 };
const WORDMARK_WIDTH =
  (WORDMARK_HEIGHT * WORDMARK_VIEWBOX.width) / WORDMARK_VIEWBOX.height;

const LOCKUP_WIDTH = FINAL_TILE_SIZE + LOCKUP_GAP + WORDMARK_WIDTH;
const TILE_FINAL_X = -LOCKUP_WIDTH / 2 + FINAL_TILE_SIZE / 2;
const TILE_FINAL_SCALE = FINAL_TILE_SIZE / NATIVE_TILE_SIZE;
const WORDMARK_LEFT = -LOCKUP_WIDTH / 2 + FINAL_TILE_SIZE + LOCKUP_GAP;

const BREATH = { scale: 0.92, ms: 160 };
const SLIDE = { delayMs: 220, ms: 400 };
/** The reveal counts as done here (the slide eases out; the rest is invisible). */
const REVEAL_DONE = 0.98;
/** The overlay is hidden after its fade; this just frees it. */
const REMOVE_AFTER_READY_MS = 5000;
/** The finished lockup stays this long before fading, so it registers. */
const EXIT_HOLD_MS = 300;
const EXIT_MS = 260;

const EASE_OUT = Easing.out(Easing.cubic);

type AnimatedSplashProps = {
  /** The first real screen is known: the splash may leave. */
  ready: boolean;
  /** Called once the overlay draws, to hide the identical native splash under it. */
  onShown: () => void;
};

/**
 * Brand intro on cold start: takes over from the native splash (same tile,
 * same place, so the swap is invisible), the tile breathes, slides left as
 * "Komerza." slides out from behind it, then everything fades into the app.
 *
 * It plays while the app gets ready; if that's faster, the exit waits for
 * the intro (about 0.8 s from the first frame). With "Reduce motion" on it
 * only fades, as soon as the app is ready.
 */
export function AnimatedSplash({ ready, onShown }: AnimatedSplashProps) {
  const reduceMotion = useReducedMotion();
  const [isRemoved, setIsRemoved] = useState(false);

  const breath = useSharedValue(1);
  // Starts at 1 with "Reduce motion": nothing to wait for.
  const slide = useSharedValue(reduceMotion ? 1 : 0);
  const isReady = useSharedValue(false);
  const exit = useSharedValue(0);

  // Starts the intro once, on the UI thread.
  useEffect(() => {
    if (reduceMotion) return;
    breath.value = withSequence(
      withTiming(BREATH.scale, { duration: BREATH.ms, easing: EASE_OUT }),
      withSpring(1, { damping: 12, stiffness: 180 }),
    );
    slide.value = withDelay(
      SLIDE.delayMs,
      withTiming(1, { duration: SLIDE.ms, easing: EASE_OUT }),
    );
  }, [reduceMotion, breath, slide]);

  // Hands "ready" to the UI thread, and removes the (by then hidden) overlay
  // from the tree a while later to free it.
  useEffect(() => {
    if (!ready) return;
    isReady.value = true;
    const timer = setTimeout(() => setIsRemoved(true), REMOVE_AFTER_READY_MS);
    return () => clearTimeout(timer);
  }, [ready, isReady]);

  // The exit is decided on the UI thread, next to the intro: on a cold start
  // animations can begin well after a JS timer would, and animation-end
  // callbacks don't reliably reach React here. Leaves once the app is ready
  // and the wordmark is in.
  useAnimatedReaction(
    () => isReady.value && slide.value >= REVEAL_DONE,
    (canLeave, couldLeave) => {
      if (canLeave && !couldLeave && exit.value === 0) {
        exit.value = withDelay(
          EXIT_HOLD_MS,
          withTiming(1, { duration: EXIT_MS, easing: EASE_OUT }),
        );
      }
    },
  );

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: 1 - exit.value,
    // Gone (and no longer catching taps) as soon as the fade ends.
    display: exit.value === 1 ? "none" : "flex",
  }));
  const lockupStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + exit.value * 0.06 }],
  }));
  const tileStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: slide.value * TILE_FINAL_X },
      { scale: breath.value * (1 + slide.value * (TILE_FINAL_SCALE - 1)) },
    ],
  }));
  // Transform only (no per-frame layout): the wordmark slides into a fixed clip.
  const revealStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (slide.value - 1) * WORDMARK_WIDTH }],
  }));

  if (isRemoved) return null;

  return (
    <Animated.View
      style={[styles.overlay, overlayStyle]}
      onLayout={onShown}
      accessible
      accessibilityLabel="Komerza"
    >
      <Animated.View style={[styles.center, lockupStyle]}>
        {/* Wordmark first: the tile draws over it, so it slides out from behind. */}
        <View style={styles.wordmark}>
          <Animated.View style={revealStyle}>
            <Svg
              width={WORDMARK_WIDTH}
              height={WORDMARK_HEIGHT}
              viewBox={WORDMARK_VIEWBOX_ATTR}
            >
              {horizontal.wordmark.map((d) => (
                <Path key={d} d={d} fill={theme.colors.brand.darkGreen} />
              ))}
              <Path d={horizontal.dot} fill={theme.colors.brand.yellow} />
            </Svg>
          </Animated.View>
        </View>
        <Animated.View style={[styles.tile, tileStyle]}>
          <Svg
            width={NATIVE_TILE_SIZE}
            height={NATIVE_TILE_SIZE}
            viewBox={isotype.viewBox}
          >
            <Path d={isotype.square} fill={theme.colors.brand.lightGreen} />
            <Path d={isotype.isotype} fill={theme.colors.brand.darkGreen} />
            <Path d={isotype.dot} fill={theme.colors.brand.yellow} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const WORDMARK_VIEWBOX_ATTR = `${WORDMARK_VIEWBOX.x} 0 ${WORDMARK_VIEWBOX.width} ${WORDMARK_VIEWBOX.height}`;

const styles = themed((theme) =>
  StyleSheet.create({
    // Same color as the native splash (app.json), so the handover is invisible.
    overlay: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surface.white,
    },
    // Zero-size anchor at the screen center; children are placed around it.
    center: {
      width: 0,
      height: 0,
    },
    tile: {
      position: "absolute",
      left: -NATIVE_TILE_SIZE / 2,
      top: -NATIVE_TILE_SIZE / 2,
    },
    wordmark: {
      position: "absolute",
      left: WORDMARK_LEFT,
      top: -WORDMARK_HEIGHT / 2,
      width: WORDMARK_WIDTH,
      height: WORDMARK_HEIGHT,
      // The clip the wordmark slides into.
      overflow: "hidden",
    },
  }),
);

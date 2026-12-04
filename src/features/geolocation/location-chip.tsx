import { View } from "react-native";

import { Tag, type TagTone } from "@/components/ui";
import { useT } from "@/shared/i18n";

import { useGeoPolicy } from "./geo-policy";
import { isPrecise, type GeoMode } from "./geo.rules";
import { useLocator } from "./locator";

/**
 * Where the location stands, on an operation screen (GEO-61..65). Hidden
 * while the mode is off. Announced politely when it changes.
 */
export function LocationChip({ mode }: { mode: GeoMode }) {
  const t = useT();
  const text = t.geolocation.chip;
  const policy = useGeoPolicy((s) => s.policy);
  const state = useLocator((s) => s.state);
  if (mode === "off" || policy === null) return null;

  const required = mode === "required";
  const problemTone: TagTone = required ? "error" : "warning";
  let label: string;
  let tone: TagTone;
  if (state.kind === "ready") {
    const precise = isPrecise(state.accuracy, policy);
    if (state.accuracy === null) label = text.ready;
    else label = precise ? text.accuracy(Math.round(state.accuracy)) : text.lowAccuracy(Math.round(state.accuracy));
    tone = precise ? "success" : problemTone;
  } else if (state.kind === "failed") {
    label = text.failed[state.reason];
    tone = problemTone;
  } else {
    label = text.searching;
    tone = "neutral";
  }
  if (required) label = text.required(label);

  return (
    <View accessibilityLiveRegion="polite">
      <Tag label={label} tone={tone} icon="location_on" />
    </View>
  );
}

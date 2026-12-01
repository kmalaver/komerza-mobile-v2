import { useState } from "react";
import { Pressable } from "react-native";

import { useT } from "@/shared/i18n";
import { theme } from "@/shared/theme";

import { Icon } from "./icon";
import { Input, type InputProps } from "./input";

export type PasswordInputProps = Omit<InputProps, "secureTextEntry" | "trailing">;

/** Input with hidden text and an eye button to reveal it (Figma login). */
export function PasswordInput(props: PasswordInputProps) {
  const t = useT();
  const [isVisible, setIsVisible] = useState(false);

  return (
    <Input
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!isVisible}
      trailing={
        <Pressable
          onPress={() => setIsVisible((visible) => !visible)}
          hitSlop={theme.sizes.hitSlop}
          role="button"
          accessibilityLabel={isVisible ? t.common.actions.hidePassword : t.common.actions.showPassword}
        >
          <Icon name={isVisible ? "visibility_off" : "visibility"} size="xs" color="contrast" />
        </Pressable>
      }
    />
  );
}

import { useEffect, useRef, useState } from "react";

import { Input, type InputProps } from "./input";

const SEARCH_DELAY = 300;

export type SearchInputProps = Omit<InputProps, "value" | "onChangeText"> & {
  /** Called with the trimmed text once typing pauses, so a list re-filters per pause, not per key. */
  onSearch: (search: string) => void;
};

/** A search box that keeps what's typed to itself: the screen only re-renders when `onSearch` fires. */
export function SearchInput({ onSearch, ...inputProps }: SearchInputProps) {
  const [value, setValue] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Input
      {...inputProps}
      value={value}
      onChangeText={(next) => {
        setValue(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onSearch(next.trim()), SEARCH_DELAY);
      }}
    />
  );
}

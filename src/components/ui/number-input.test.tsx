import { render, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";

import { NumberInput, type NumberInputProps } from "./number-input";

const onValue = jest.fn();

/** Controlled like FormNumberInput uses it. */
function Harness(props: Partial<NumberInputProps>) {
  const [value, setValue] = useState<number | undefined>(props.value);
  return (
    <NumberInput
      accessibilityLabel="Amount"
      {...props}
      value={value}
      onChangeValue={(next) => {
        setValue(next);
        onValue(next);
      }}
    />
  );
}

beforeEach(() => onValue.mockClear());

describe("NumberInput", () => {
  it("reports whole numbers, ignoring separators and letters", async () => {
    const user = userEvent.setup();
    await render(<Harness />);

    await user.type(screen.getByLabelText("Amount"), "1.5a00");

    expect(screen.getByLabelText("Amount")).toHaveDisplayValue("1500");
    expect(onValue).toHaveBeenLastCalledWith(1500);
  });

  it("keeps a trailing separator while typing decimals, in the money locale", async () => {
    const user = userEvent.setup();
    await render(<Harness decimals={2} />);
    const input = screen.getByLabelText("Amount");

    await user.type(input, "12.");
    expect(input).toHaveDisplayValue("12,");
    expect(onValue).toHaveBeenLastCalledWith(12);

    await user.type(input, "345");
    expect(input).toHaveDisplayValue("12,34");
    expect(onValue).toHaveBeenLastCalledWith(12.34);
  });

  it("shows a computed value without float noise", async () => {
    await render(<Harness decimals={2} value={0.1 + 0.2} />);

    expect(screen.getByLabelText("Amount")).toHaveDisplayValue("0,3");
  });

  it("reports undefined when cleared, so required checks can tell it from 0", async () => {
    const user = userEvent.setup();
    await render(<Harness value={250} />);
    const input = screen.getByLabelText("Amount");
    expect(input).toHaveDisplayValue("250");

    await user.clear(input);

    expect(input).toHaveDisplayValue("");
    expect(onValue).toHaveBeenLastCalledWith(undefined);
  });

  it("drops a minus sign unless negatives are allowed", async () => {
    const user = userEvent.setup();
    await render(<Harness />);
    await user.type(screen.getByLabelText("Amount"), "-5");
    expect(onValue).toHaveBeenLastCalledWith(5);
  });
});

import { render, screen, userEvent } from "@testing-library/react-native";

import { StepperInput } from "./stepper-input";

const labels = { decreaseLabel: "Una cuota menos", increaseLabel: "Una cuota más", accessibilityLabel: "Cuotas" };

describe("StepperInput", () => {
  it("steps by one", async () => {
    const onChangeValue = jest.fn();
    const user = userEvent.setup();
    await render(<StepperInput {...labels} value={5} onChangeValue={onChangeValue} min={1} max={10} />);

    await user.press(screen.getByRole("button", { name: "Una cuota más" }));
    expect(onChangeValue).toHaveBeenLastCalledWith(6);
    await user.press(screen.getByRole("button", { name: "Una cuota menos" }));
    expect(onChangeValue).toHaveBeenLastCalledWith(4);
  });

  it("disables the buttons at the limits", async () => {
    await render(<StepperInput {...labels} value={1} onChangeValue={jest.fn()} min={1} max={1} />);

    expect(screen.getByRole("button", { name: "Una cuota menos" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Una cuota más" })).toBeDisabled();
  });

  it("starts from the minimum when empty", async () => {
    const onChangeValue = jest.fn();
    const user = userEvent.setup();
    await render(<StepperInput {...labels} value={undefined} onChangeValue={onChangeValue} min={1} />);

    await user.press(screen.getByRole("button", { name: "Una cuota más" }));
    expect(onChangeValue).toHaveBeenCalledWith(2);
  });
});

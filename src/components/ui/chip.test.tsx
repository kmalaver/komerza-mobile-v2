import { render, screen, userEvent } from "@testing-library/react-native";

import { Chip } from "./chip";

describe("Chip", () => {
  it("shows its count and toggles", async () => {
    const onSelectedChange = jest.fn();
    const user = userEvent.setup();
    await render(<Chip label="Con pago" count={3} selected={false} onSelectedChange={onSelectedChange} />);

    const chip = screen.getByRole("checkbox", { name: "Con pago (3)" });
    expect(chip).not.toBeChecked();
    await user.press(chip);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
  });

  it("reports turning off when selected", async () => {
    const onSelectedChange = jest.fn();
    const user = userEvent.setup();
    await render(<Chip label="Creados hoy" selected onSelectedChange={onSelectedChange} />);

    expect(screen.getByRole("checkbox", { name: "Creados hoy" })).toBeChecked();
    await user.press(screen.getByRole("checkbox", { name: "Creados hoy" }));
    expect(onSelectedChange).toHaveBeenCalledWith(false);
  });
});

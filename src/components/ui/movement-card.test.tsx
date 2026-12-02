import { render, screen, userEvent } from "@testing-library/react-native";

import { MovementCard } from "./movement-card";

describe("MovementCard", () => {
  it("shows the movement and opens it on press", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await render(
      <MovementCard
        icon="money_off"
        tone="neutral"
        title="Gasto"
        subtitle="Gasolina"
        amount="$ 75.000"
        date="16 mar 2026"
        accessibilityLabel="Ver Gasto Gasolina $ 75.000"
        onPress={onPress}
      />,
    );

    expect(screen.getByText("Gasolina")).toBeOnTheScreen();
    expect(screen.getByText("16 mar 2026")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Ver Gasto Gasolina $ 75.000" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("shows the status tag instead of the date", async () => {
    await render(
      <MovementCard
        icon="money_off"
        tone="neutral"
        title="Gasto"
        amount="$ 30.000"
        date="16 mar 2026"
        tag={{ label: "Pendiente", tone: "warning" }}
        accessibilityLabel="Ver"
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText("Pendiente")).toBeOnTheScreen();
    expect(screen.queryByText("16 mar 2026")).not.toBeOnTheScreen();
  });
});

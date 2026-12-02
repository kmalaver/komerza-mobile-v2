import { render, screen, userEvent } from "@testing-library/react-native";

import { Tabs } from "./tabs";

const items = [
  { id: "all", label: "Todos" },
  { id: "income", label: "Ingresos" },
] as const;

describe("Tabs", () => {
  it("marks the selected tab and reports a new choice", async () => {
    const onValueChange = jest.fn();
    const user = userEvent.setup();
    await render(<Tabs items={items} value="all" onValueChange={onValueChange} />);

    expect(screen.getByRole("tab", { name: "Todos" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Ingresos" })).not.toBeSelected();

    await user.press(screen.getByRole("tab", { name: "Ingresos" }));
    expect(onValueChange).toHaveBeenCalledWith("income");
  });

  it("ignores a press on the selected tab", async () => {
    const onValueChange = jest.fn();
    const user = userEvent.setup();
    await render(<Tabs items={items} value="all" onValueChange={onValueChange} />);

    await user.press(screen.getByRole("tab", { name: "Todos" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

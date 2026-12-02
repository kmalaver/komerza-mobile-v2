import { render, screen, userEvent } from "@testing-library/react-native";

import { getT } from "@/shared/i18n";

import { PhotoStrip } from "./photo-strip";

const text = getT().common.photos;
const uris = ["file:///a.webp", "file:///b.webp", "file:///c.webp"];

describe("PhotoStrip", () => {
  it("opens the tapped photo full screen and closes it", async () => {
    const user = userEvent.setup();
    await render(<PhotoStrip uris={uris} />);
    expect(screen.queryByText(text.position(2, 3))).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: text.view(2) }));
    expect(screen.getByText(text.position(2, 3))).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: getT().common.actions.close }));
    expect(screen.queryByText(text.position(2, 3))).not.toBeOnTheScreen();
  });

  it("still removes a photo from its own button", async () => {
    const onRemove = jest.fn();
    const user = userEvent.setup();
    await render(<PhotoStrip uris={uris} onRemove={onRemove} />);

    await user.press(screen.getByRole("button", { name: text.remove(3) }));
    expect(onRemove).toHaveBeenCalledWith(2);
    expect(screen.queryByText(text.position(3, 3))).not.toBeOnTheScreen();
  });
});

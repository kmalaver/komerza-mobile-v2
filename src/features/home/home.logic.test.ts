import { latestActivity } from "./home.logic";
import type { ActivityItem } from "./home.types";

const item = (id: string, occurredAt: string): ActivityItem => ({
  id,
  kind: "payment",
  customerName: null,
  movementTypeName: null,
  amount: 1,
  occurredAt,
});

describe("latestActivity", () => {
  it("sorts newest first and keeps the limit (HOME-32)", () => {
    const items = [
      item("a", "2026-12-03T08:00:00Z"),
      item("b", "2026-12-03T10:00:00Z"),
      item("c", "2026-12-03T09:00:00Z"),
    ];
    expect(latestActivity(items, 2).map((i) => i.id)).toEqual(["b", "c"]);
  });
});

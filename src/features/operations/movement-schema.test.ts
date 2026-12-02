import * as v from "valibot";

import { MAX_AMOUNT, MAX_COMMENTS, MAX_PHOTOS, MovementSchema } from "./movement-schema";

const valid = {
  movementTypeId: "type-1",
  amount: 75_000,
  comments: "  Tanqueo moto ",
  photos: [],
};

function invalidFields(input: unknown) {
  const result = v.safeParse(MovementSchema, input);
  return result.success ? [] : result.issues.map((issue) => v.getDotPath(issue));
}

describe("MovementSchema", () => {
  it("accepts a valid movement and trims the comments", () => {
    expect(v.parse(MovementSchema, valid).comments).toBe("Tanqueo moto");
  });

  it("keeps existing and new photos", () => {
    const photos = [{ id: "file-1", uri: "https://media/x.jpg" }, { uri: "file:///new.jpg" }];
    expect(v.parse(MovementSchema, { ...valid, photos }).photos).toEqual(photos);
  });

  it.each([
    ["movementTypeId", ""],
    ["amount", undefined],
    ["amount", 0],
    ["amount", 10.5],
    ["amount", MAX_AMOUNT + 1],
    ["comments", "   "],
    ["comments", "x".repeat(MAX_COMMENTS + 1)],
  ])("rejects %s = %p", (field, value) => {
    expect(invalidFields({ ...valid, [field]: value })).toContain(field);
  });

  it("accepts the maximum amount", () => {
    expect(invalidFields({ ...valid, amount: MAX_AMOUNT })).toEqual([]);
  });

  it("rejects more photos than allowed", () => {
    const photos = Array.from({ length: MAX_PHOTOS + 1 }, (_, i) => ({ uri: `file:///${i}.jpg` }));
    expect(invalidFields({ ...valid, photos })).toContain("photos");
  });
});

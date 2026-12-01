import * as v from "valibot";

import { getT } from "@/shared/i18n";

import { UnlockSchema } from "./unlock-schema";

const errorOf = (password: string) => {
  const result = v.safeParse(UnlockSchema, { password });
  return result.success ? undefined : result.issues[0].message;
};

describe("UnlockSchema", () => {
  it("requires the password", () => {
    expect(errorOf("")).toBe(getT().access.password.required);
  });

  it.each(["123", "12345", "12a4", " 123"])("rejects %j", (password) => {
    expect(errorOf(password)).toBe(getT().access.password.length);
  });

  it("accepts 4 digits", () => {
    expect(errorOf("0429")).toBeUndefined();
  });
});

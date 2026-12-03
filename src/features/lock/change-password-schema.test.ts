import * as v from "valibot";

import { getT } from "@/shared/i18n";

import { CurrentPasswordSchema, newPasswordSchema } from "./change-password-schema";

const m = getT().settings.changePassword;

/** The first message of each field, as the form shows it. */
const issues = (result: v.SafeParseResult<v.GenericSchema>) =>
  result.success ? [] : Object.values(v.flatten(result.issues).nested ?? {}).map((messages) => messages?.[0]);

describe("CurrentPasswordSchema", () => {
  it("requires 4 digits (AUTH-15)", () => {
    expect(issues(v.safeParse(CurrentPasswordSchema, { current: "" }))).toEqual([m.currentRequired]);
    expect(issues(v.safeParse(CurrentPasswordSchema, { current: "12a4" }))).toEqual([m.length]);
    expect(issues(v.safeParse(CurrentPasswordSchema, { current: "0429" }))).toEqual([]);
  });
});

describe("newPasswordSchema", () => {
  const schema = newPasswordSchema("1111");

  it("accepts a new password typed twice", () => {
    expect(issues(v.safeParse(schema, { password: "2468", confirm: "2468" }))).toEqual([]);
  });

  it("requires both fields (AUTH-20)", () => {
    expect(issues(v.safeParse(schema, { password: "", confirm: "" }))).toEqual([m.newRequired, m.confirmRequired]);
  });

  it("requires a match (AUTH-21)", () => {
    expect(issues(v.safeParse(schema, { password: "2468", confirm: "2469" }))).toEqual([m.mismatch]);
  });

  it("refuses the current password (AUTH-22)", () => {
    expect(issues(v.safeParse(schema, { password: "1111", confirm: "1111" }))).toEqual([m.sameAsCurrent]);
  });
});

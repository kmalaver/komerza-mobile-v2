import { getPairAction } from "./pair-action";

describe("getPairAction", () => {
  it("waits while the registration is pending", () => {
    expect(getPairAction({ isError: false, isSuccess: false })).toBe("wait");
  });

  it("offers to retry a failed registration", () => {
    expect(getPairAction({ isError: true, isSuccess: false })).toBe("retryRegister");
  });

  it("validates once registered", () => {
    expect(getPairAction({ isError: false, isSuccess: true })).toBe("validate");
  });
});

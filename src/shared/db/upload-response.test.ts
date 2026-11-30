import { classifyUploadResponse } from "./upload-response";

describe("classifyUploadResponse", () => {
  it("completes on ok", () => {
    expect(classifyUploadResponse(200, { status: "ok" })).toEqual({ kind: "ok" });
  });

  it("returns the rejection details", () => {
    expect(
      classifyUploadResponse(200, {
        status: "rejected",
        code: "powersync.cash_closed",
        message: "La caja está cerrada",
        op_index: 1,
        table: "presales",
        id: "p1",
      }),
    ).toEqual({
      kind: "rejected",
      code: "powersync.cash_closed",
      message: "La caja está cerrada",
      opIndex: 1,
      table: "presales",
      id: "p1",
    });
  });

  it("fills missing rejection fields", () => {
    expect(classifyUploadResponse(200, { status: "rejected" })).toEqual({
      kind: "rejected",
      code: "unknown",
      message: "",
      opIndex: null,
      table: null,
      id: null,
    });
  });

  it.each([401, 500, 502, 503])("retries on HTTP %i", (status) => {
    expect(classifyUploadResponse(status, { status: "ok" }).kind).toBe("retry");
  });

  it.each([null, "<html>", {}, { status: "weird" }])("retries on a 2xx it doesn't understand (%p)", (body) => {
    expect(classifyUploadResponse(200, body).kind).toBe("retry");
  });
});

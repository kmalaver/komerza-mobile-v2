import { classifyBatchResponse, classifyUploadResponse } from "./upload-response";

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

describe("classifyBatchResponse", () => {
  const rejected = { status: "rejected", code: "powersync.not_allowed", message: "No", op_index: 0, table: "units", id: "u1" };

  it("returns each transaction's outcome, in order", () => {
    expect(classifyBatchResponse(200, { results: [{ status: "ok" }, rejected, { status: "ok" }] }, 3)).toEqual({
      kind: "results",
      outcomes: [
        { kind: "ok" },
        { kind: "rejected", code: "powersync.not_allowed", message: "No", opIndex: 0, table: "units", id: "u1" },
        { kind: "ok" },
      ],
      retry: false,
    });
  });

  it("keeps a partial batch: the rest goes in the next call", () => {
    expect(classifyBatchResponse(200, { results: [{ status: "ok" }] }, 3)).toEqual({
      kind: "results",
      outcomes: [{ kind: "ok" }],
      retry: false,
    });
  });

  it("passes on the server's retry after a partial batch", () => {
    expect(classifyBatchResponse(200, { results: [{ status: "ok" }], retry: true }, 3)).toMatchObject({
      kind: "results",
      retry: true,
    });
  });

  it("stops at a result it doesn't understand", () => {
    expect(classifyBatchResponse(200, { results: [{ status: "ok" }, { status: "weird" }, { status: "ok" }] }, 3)).toEqual({
      kind: "results",
      outcomes: [{ kind: "ok" }],
      retry: true,
    });
  });

  it.each([401, 500, 502, 503])("retries everything on HTTP %i", (status) => {
    expect(classifyBatchResponse(status, { results: [{ status: "ok" }] }, 1).kind).toBe("retry");
  });

  it.each([
    ["no body", null],
    ["no results", {}],
    ["empty results", { results: [] }],
    ["more results than sent", { results: [{ status: "ok" }, { status: "ok" }] }],
    ["first result not understood", { results: [{ status: "weird" }] }],
  ])("retries everything on %s", (_, body) => {
    expect(classifyBatchResponse(200, body, 1).kind).toBe("retry");
  });
});

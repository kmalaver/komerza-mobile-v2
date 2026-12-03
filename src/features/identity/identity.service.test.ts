import { ApiError } from "@/shared/api/api-error";

import { toIdentity, toVerificationError } from "./identity.service";

// Only the classification and the flow are tested; no requests go out.
jest.mock("@/shared/api/api-client", () => ({ api: {} }));

describe("toVerificationError", () => {
  it.each([
    ["no response (offline, timeout)", new TypeError("Network request failed"), "unavailable"],
    ["provider down", new ApiError(400, "x", { code: "identity.provider_unavailable" }), "unavailable"],
    ["not configured", new ApiError(400, "x", { code: "identity.not_configured" }), "unavailable"],
    ["5xx", new ApiError(503, "x"), "unavailable"],
    ["408", new ApiError(408, "x"), "unavailable"],
    ["429", new ApiError(429, "x"), "unavailable"],
    ["customer not uploaded", new ApiError(404, "x", { code: "identity.customer_not_found" }), "customer_not_found"],
    ["turned off", new ApiError(403, "x", { code: "identity.disabled" }), "disabled"],
    ["older API (route missing)", new ApiError(404, "Not Found"), "not_supported"],
    ["anything else", new ApiError(422, "x", { code: "identity.bad" }), "other"],
  ])("%s (IDV-49..53)", (_label, error, kind) => {
    expect(toVerificationError(error).kind).toBe(kind);
  });

  it("keeps the server message", () => {
    expect(toVerificationError(new ApiError(422, "Documento inválido")).message).toBe("Documento inválido");
  });
});

describe("toIdentity (IDV-54)", () => {
  it("maps the API identity", () => {
    expect(
      toIdentity({ first_name: "Ana", last_name: null, document_number: "123", document_type_id: 4, birth_date: "" }),
    ).toEqual({ firstName: "Ana", lastName: "", documentNumber: "123", documentTypeId: "4", birthDate: null });
    expect(toIdentity({ first_name: "", last_name: "", document_number: "", document_type_id: null, birth_date: "1990-01-02" })).toEqual(
      expect.objectContaining({ documentTypeId: null, birthDate: "1990-01-02" }),
    );
    expect(toIdentity(null)).toBeNull();
  });
});

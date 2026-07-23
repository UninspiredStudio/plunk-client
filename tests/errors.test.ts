import { describe, expect, test } from "bun:test";
import { PlunkApiError } from "../src/errors";

describe("PlunkApiError", () => {
  const ISO_DATE = "2025-11-30T10:30:00.000Z";

  test("constructor sets message and fields", () => {
    const error = new PlunkApiError(
      {
        code: "NOT_FOUND",
        message: "Contact not found",
        statusCode: 404,
        requestId: "req_abc",
        errors: [{ field: "id", message: "Invalid", code: "invalid" }],
        suggestion: "Check the contact ID.",
        details: { id: "cnt_missing" },
      },
      ISO_DATE
    );

    expect(error.message).toBe("[NOT_FOUND] Contact not found");
    expect(error.name).toBe("PlunkApiError");
    expect(error.code).toBe("NOT_FOUND");
    expect(error.statusCode).toBe(404);
    expect(error.requestId).toBe("req_abc");
    expect(error.errors).toEqual([
      { field: "id", message: "Invalid", code: "invalid" },
    ]);
    expect(error.suggestion).toBe("Check the contact ID.");
    expect(error.details).toEqual({ id: "cnt_missing" });
    expect(error.timestamp?.toISOString()).toBe(ISO_DATE);
  });

  test("constructor ignores invalid timestamp", () => {
    const error = new PlunkApiError(
      {
        code: "UNKNOWN_ERROR",
        message: "Failed",
        statusCode: 500,
      },
      "not-a-date"
    );

    expect(error.timestamp).toBeUndefined();
  });

  test("isErrorEnvelope returns true for valid envelope", () => {
    expect(
      PlunkApiError.isErrorEnvelope({
        success: false,
        error: { code: "X", message: "Y", statusCode: 400 },
        timestamp: ISO_DATE,
      })
    ).toBe(true);
  });

  test("isErrorEnvelope returns false for invalid values", () => {
    expect(PlunkApiError.isErrorEnvelope(null)).toBe(false);
    expect(PlunkApiError.isErrorEnvelope({ success: true })).toBe(false);
    expect(
      PlunkApiError.isErrorEnvelope({ success: false, error: null })
    ).toBe(false);
  });

  test("fromResponse parses detailed envelope", () => {
    const error = PlunkApiError.fromResponse(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          statusCode: 422,
          requestId: "req_123",
        },
        timestamp: ISO_DATE,
      },
      422
    );

    expect(error).toBeInstanceOf(PlunkApiError);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.statusCode).toBe(422);
    expect(error.requestId).toBe("req_123");
    expect(error.timestamp?.toISOString()).toBe(ISO_DATE);
  });

  test("fromResponse falls back to UNKNOWN_ERROR", () => {
    const error = PlunkApiError.fromResponse({ message: "Bad gateway" }, 502);

    expect(error.code).toBe("UNKNOWN_ERROR");
    expect(error.message).toBe("[UNKNOWN_ERROR] Bad gateway");
    expect(error.statusCode).toBe(502);
  });

  test("fromResponse uses status fallback message when body is empty", () => {
    const error = PlunkApiError.fromResponse(undefined, 500);

    expect(error.code).toBe("UNKNOWN_ERROR");
    expect(error.message).toBe("[UNKNOWN_ERROR] Request failed with status 500");
    expect(error.statusCode).toBe(500);
  });
});

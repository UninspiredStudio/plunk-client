export interface PlunkFieldError {
  field: string;
  message: string;
  code: string;
}

export interface PlunkErrorBody {
  code: string;
  message: string;
  statusCode: number;
  requestId?: string;
  errors?: PlunkFieldError[];
  suggestion?: string;
  details?: Record<string, unknown>;
}

export interface ErrorEnvelope {
  success: false;
  error: PlunkErrorBody;
  timestamp: string;
}

export class PlunkApiError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly requestId?: string;
  readonly errors?: PlunkFieldError[];
  readonly suggestion?: string;
  readonly details?: Record<string, unknown>;
  readonly timestamp?: Date;

  constructor(error: PlunkErrorBody, timestamp?: string) {
    super(`[${error.code}] ${error.message}`);
    this.name = "PlunkApiError";
    this.code = error.code;
    this.statusCode = error.statusCode;
    this.requestId = error.requestId;
    this.errors = error.errors;
    this.suggestion = error.suggestion;
    this.details = error.details;
    if (timestamp) {
      const parsed = Date.parse(timestamp);
      if (!isNaN(parsed)) {
        this.timestamp = new Date(parsed);
      }
    }
  }

  static isErrorEnvelope(value: unknown): value is ErrorEnvelope {
    return (
      typeof value === "object" &&
      value !== null &&
      "success" in value &&
      value.success === false &&
      "error" in value &&
      typeof value.error === "object" &&
      value.error !== null
    );
  }

  static fromResponse(body: unknown, fallbackStatus: number): PlunkApiError {
    if (PlunkApiError.isErrorEnvelope(body)) {
      return new PlunkApiError(body.error, body.timestamp);
    }

    return new PlunkApiError({
      code: "UNKNOWN_ERROR",
      message:
        typeof body === "object" && body !== null && "message" in body
          ? String((body as { message: unknown }).message)
          : `Request failed with status ${fallbackStatus}`,
      statusCode: fallbackStatus,
    });
  }
}

export type QuickActionErrorCode =
  | "NOT_INSTALLED"
  | "UNSUPPORTED_VERSION"
  | "NOT_AUTHENTICATED"
  | "INVALID_MODEL"
  | "MODEL_UNAVAILABLE"
  | "PROVIDER_REJECTED"
  | "NO_TEXT"
  | "CANCELLED"
  | "TIMEOUT"
  | "SERVER_UNAVAILABLE"
  | "SECURITY_POLICY_VIOLATION"
  | "UNKNOWN";

export class OpenCodeQuickActionError extends Error {
  constructor(
    public readonly code: QuickActionErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "OpenCodeQuickActionError";
  }
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const value = error as { message?: string; data?: { message?: string }; error?: unknown; name?: string };
    return value.data?.message ?? value.message ?? (value.error ? errorText(value.error) : (value.name ?? ""));
  }
  return "";
}

export function normalizeError(error: unknown): OpenCodeQuickActionError {
  if (error instanceof OpenCodeQuickActionError) return error;

  const message = errorText(error);
  const lower = message.toLowerCase();
  const name = error && typeof error === "object" && "name" in error ? String(error.name) : "";

  if (name === "AbortError" || lower.includes("aborted") || lower.includes("cancelled")) {
    return new OpenCodeQuickActionError("CANCELLED", "The request was cancelled.", { cause: error });
  }
  if (name === "ProviderAuthError" || lower.includes("auth") || lower.includes("credential")) {
    return new OpenCodeQuickActionError("NOT_AUTHENTICATED", "OpenCode is not connected to a provider.", {
      cause: error,
    });
  }
  if (lower.includes("model") && (lower.includes("not found") || lower.includes("unknown"))) {
    return new OpenCodeQuickActionError("MODEL_UNAVAILABLE", "The configured model is unavailable.", { cause: error });
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return new OpenCodeQuickActionError("TIMEOUT", "OpenCode took too long to respond.", { cause: error });
  }
  if (lower.includes("fetch") || lower.includes("connect") || lower.includes("server")) {
    return new OpenCodeQuickActionError("SERVER_UNAVAILABLE", "The OpenCode server is unavailable.", { cause: error });
  }
  if (name === "APIError" || lower.includes("provider")) {
    return new OpenCodeQuickActionError("PROVIDER_REJECTED", "The provider rejected the request.", { cause: error });
  }

  return new OpenCodeQuickActionError("UNKNOWN", message || "OpenCode could not complete the request.", {
    cause: error,
  });
}

export function displayError(error: unknown): string {
  return normalizeError(error).message;
}

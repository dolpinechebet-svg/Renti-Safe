const SAFE_ERROR_REASONS: Record<string, string> = {
  P1000: "database authentication failed",
  P1001: "database server is unreachable",
  P1002: "database connection timed out",
  P1003: "database was not found",
  P1013: "database connection configuration is invalid",
  P1017: "database connection closed unexpectedly",
  P2021: "expected database table was not found",
  P2022: "expected database column was not found",
};

function getSafeErrorCode(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return "UNKNOWN";
  }

  const { code } = error;
  return typeof code === "string" && /^[A-Z][A-Z0-9_]{0,40}$/.test(code)
    ? code
    : "UNKNOWN";
}

export function formatSafeServiceError(context: string, error: unknown): string {
  const code = getSafeErrorCode(error);
  const reason = SAFE_ERROR_REASONS[code] ?? "operation failed";
  return `${context} failed (code ${code}): ${reason}.`;
}

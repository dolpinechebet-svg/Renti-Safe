import type { RentalListing } from "../types";

export interface HomeListingResult {
  listings: RentalListing[];
  unavailable: boolean;
}

function getPrismaErrorCode(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return "none";
  }

  const { code } = error;
  return typeof code === "string" && /^P\d{4}$/.test(code) ? code : "none";
}

function getSafeErrorReason(error: unknown): string {
  const message =
    typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  const lastLine = message.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).pop();
  const reason = lastLine || "Unknown error";

  return reason
    .replace(/\b(password|passwd|pwd)\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;]+)/gi, "$1=[redacted]")
    .replace(/\b([A-Z][A-Z0-9_]*(?:URL|KEY|SECRET|PASSWORD|TOKEN))\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;]+)/g, "$1=[redacted]")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'`]+/gi, "[redacted connection string]")
    .replace(/(database server at\s+)(?:`[^`]*`|'[^']*'|"[^"]*"|[^\s,;]+)/gi, "$1[redacted host]")
    .replace(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?\b/gi, "[redacted host]")
    .replace(/\b(?:localhost|127\.0\.0\.1)(?::\d+)?\b/gi, "[redacted host]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, "[redacted host]")
    .replace(/\[[0-9a-f:]+\](?::\d+)?/gi, "[redacted host]")
    .slice(0, 240);
}

export async function loadHomeListings(
  fetchListings: () => Promise<RentalListing[]>,
  logError: (message: string) => void = (message) => console.error(message),
): Promise<HomeListingResult> {
  try {
    return { listings: await fetchListings(), unavailable: false };
  } catch (error) {
    const code = getPrismaErrorCode(error);
    const reason = getSafeErrorReason(error);
    logError(`Home page rental listing query failed. code=${code} reason=${reason}`);
    return { listings: [], unavailable: true };
  }
}

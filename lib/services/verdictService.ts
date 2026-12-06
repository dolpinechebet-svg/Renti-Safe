export interface VerdictChecks {
  houseExists: boolean;
  caretakerIdMatch: boolean;
  kplcMatch: boolean;
  duplicateListing: boolean;
}

export interface Verdict {
  verdict: "GREEN" | "RED";
  riskScore: number;
}

export function calculateVerdict(checks: VerdictChecks): Verdict {
  const riskScore = [
    !checks.houseExists,
    !checks.caretakerIdMatch,
    !checks.kplcMatch,
    checks.duplicateListing,
  ].filter(Boolean).length * 25;

  return { verdict: riskScore > 0 ? "RED" : "GREEN", riskScore };
}

import type { ScamFlag } from "../types";

export interface PendingFlagInput {
  landlord_phone: string;
  reason: string;
  linked_request_id: string | null;
  evidence_urls: string[];
}

export interface FlagServiceDependencies {
  findPendingFlagByPhone(phone: string): Promise<ScamFlag | null>;
  savePendingFlag(values: PendingFlagInput): Promise<ScamFlag | null>;
}

export async function createPendingFlag(
  values: PendingFlagInput,
  dependencies: FlagServiceDependencies,
): Promise<ScamFlag> {
  const existing = await dependencies.findPendingFlagByPhone(values.landlord_phone);
  if (existing) return existing;

  const saved = await dependencies.savePendingFlag(values);
  if (saved) return saved;

  const concurrent = await dependencies.findPendingFlagByPhone(values.landlord_phone);
  if (concurrent) return concurrent;
  throw new Error("Could not save pending scam flag.");
}

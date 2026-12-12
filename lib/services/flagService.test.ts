import assert from "node:assert/strict";
import test from "node:test";
import type { ScamFlag } from "../types";
import { createPendingFlag, type PendingFlagInput } from "./flagService";

const existing: ScamFlag = {
  id: "flag-1",
  landlord_phone: "+254712345456",
  reason: "Already pending",
  linked_request_id: "request-1",
  evidence_urls: ["agent/photo.jpg"],
  status: "pending_review",
  flagged_at: "2026-01-01T00:00:00.000Z",
};

test("reuses an existing pending flag for the same phone", async () => {
  let saveCalled = false;
  const flag = await createPendingFlag({
    landlord_phone: "0712345456",
    reason: "New report",
    linked_request_id: "request-2",
    evidence_urls: ["agent/photo-2.jpg"],
  }, {
    findPendingFlagByPhone: async () => existing,
    savePendingFlag: async () => {
      saveCalled = true;
      return null;
    },
  });
  assert.equal(flag.id, existing.id);
  assert.equal(saveCalled, false);
});

test("creates a pending flag when no flag exists for the phone", async () => {
  const input: PendingFlagInput = {
    landlord_phone: "0712345456",
    reason: "Agent report requires review",
    linked_request_id: "request-2",
    evidence_urls: ["agent/photo-2.jpg"],
  };
  let savedInput: PendingFlagInput | null = null;
  const created: ScamFlag = {
    id: "flag-2",
    ...input,
    status: "pending_review",
    flagged_at: "2026-01-02T00:00:00.000Z",
  };

  const result = await createPendingFlag(input, {
    findPendingFlagByPhone: async () => null,
    savePendingFlag: async (values) => {
      savedInput = values;
      return created;
    },
  });

  assert.deepEqual(savedInput, input);
  assert.deepEqual(result, created);
  assert.equal(result.status, "pending_review");
});
